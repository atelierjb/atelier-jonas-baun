import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { set, setIfMissing, unset, useClient, type ObjectInputProps } from "sanity";
import { Box, Button, Card, Flex, Stack, Text, TextInput } from "@sanity/ui";
import { PauseIcon } from "@sanity/icons/Pause";
import { PlayIcon } from "@sanity/icons/Play";
import { ResetIcon } from "@sanity/icons/Reset";
import { ChevronLeftIcon } from "@sanity/icons/ChevronLeft";
import { ChevronRightIcon } from "@sanity/icons/ChevronRight";
import { ImageIcon } from "@sanity/icons/Image";
import { createImageUrlBuilder } from "@sanity/image-url";
import { bunnyMp4, bunnyPoster, extractGuid } from "@/lib/bunny";
import { apiVersion } from "./env";

type Value = {
    guid?: string;
    poster?: { asset?: { _ref: string } };
    posterTime?: number;
};

/**
 * Bunny does not say what the frame rate is, and these are screen recordings
 * that are near enough all 30fps. A step that is slightly off only means one
 * extra press — the capture always takes whatever frame is actually painted.
 */
const FRAME = 1 / 30;

type Status = "idle" | "checking" | "found" | "missing" | "blocked" | "error";

const formatTime = (t: number) => {
    const m = Math.floor(t / 60);
    const s = (t % 60).toFixed(2).padStart(5, "0");
    return `${m}:${s}`;
};

/**
 * The `bunnyVideo` input: paste a Bunny link, scrub to a frame, make it the cover.
 *
 * **Why capture in the browser.** Bunny has no URL that serves a thumbnail at
 * an arbitrary time, and its "set thumbnail" API would need a library key in the
 * Studio and would overwrite the poster for every other use of that video. The
 * zone sends `Access-Control-Allow-Origin: *`, so a `crossOrigin="anonymous"`
 * video can be drawn into a canvas untainted; the frame is uploaded as an
 * ordinary Sanity image and its time stored beside it. The site starts playback
 * at that time, which is what makes the poster hand over without a cut.
 *
 * **Changing the video clears the cover.** A frame from one guid is never a
 * valid cover for another, so a new paste unsets both fields in the same patch.
 */
export default function BunnyVideoInput(props: ObjectInputProps<Value>) {
    const { value, onChange, readOnly } = props;
    const guid = value?.guid ?? null;

    const client = useClient({ apiVersion });
    const imageUrl = useMemo(() => createImageUrlBuilder(client), [client]);

    const videoRef = useRef<HTMLVideoElement>(null);
    const [draft, setDraft] = useState(guid ?? "");
    const [syncedGuid, setSyncedGuid] = useState(guid);
    const [check, setCheck] = useState<{ guid: string; status: Status } | null>(null);
    const [duration, setDuration] = useState(0);
    const [time, setTime] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [capturing, setCapturing] = useState(false);
    const [captureError, setCaptureError] = useState<string | null>(null);

    // Keep the field in step with changes made elsewhere — another editor, an
    // undo — without clobbering a paste that has not resolved to a guid yet.
    // Adjusted during render rather than in an effect, so the stale draft is
    // never committed.
    if (guid !== syncedGuid) {
        setSyncedGuid(guid);
        setDraft((current) => (extractGuid(current) === guid ? current : guid ?? ""));
    }

    // The curl check from lib/bunny.ts, done for the editor. A guid from another
    // library 404s on this zone, and that is far easier to catch here than as
    // a blank card on the site. A 403 is a different failure entirely — the
    // hotlink protection refusing a request with no Referer — so it gets its
    // own message rather than being reported as a missing video.
    //
    // A result belongs to the guid it was checked for, so a new guid reads as
    // "checking" until its own answer lands, with nothing to reset.
    const status: Status = !guid ? "idle" : check?.guid === guid ? check.status : "checking";
    useEffect(() => {
        if (!guid) return;
        const controller = new AbortController();
        const settle = (status: Status) => setCheck({ guid, status });
        fetch(bunnyMp4(guid), { method: "HEAD", signal: controller.signal })
            .then((res) =>
                settle(res.ok ? "found" : res.status === 404 ? "missing" : res.status === 403 ? "blocked" : "error")
            )
            .catch(() => {
                if (!controller.signal.aborted) settle("error");
            });
        return () => controller.abort();
    }, [guid]);

    const handlePaste = (text: string) => {
        setDraft(text);
        if (!text.trim()) {
            onChange(unset());
            return;
        }
        const next = extractGuid(text);
        if (!next || next === guid) return;
        onChange([
            setIfMissing({ _type: "bunnyVideo" }),
            set(next, ["guid"]),
            unset(["poster"]),
            unset(["posterTime"]),
        ]);
    };

    const seek = useCallback((t: number) => {
        const video = videoRef.current;
        if (!video || !Number.isFinite(video.duration)) return;
        video.currentTime = Math.min(Math.max(t, 0), video.duration);
    }, []);

    const togglePlay = () => {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) video.play().catch(() => {});
        else video.pause();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        videoRef.current?.pause();
        const step = e.shiftKey ? 1 : FRAME;
        seek((videoRef.current?.currentTime ?? 0) + (e.key === "ArrowLeft" ? -step : step));
    };

    const captureFrame = async () => {
        const video = videoRef.current;
        if (!video || !guid) return;
        video.pause();
        setCapturing(true);
        setCaptureError(null);
        try {
            const at = video.currentTime;
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext("2d")!.drawImage(video, 0, 0);
            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
            if (!blob) throw new Error("The browser could not encode the frame.");

            const asset = await client.assets.upload("image", blob, {
                filename: `${guid}-${at.toFixed(2)}s.jpg`,
            });
            onChange([
                setIfMissing({ _type: "bunnyVideo" }),
                set({ _type: "image", asset: { _type: "reference", _ref: asset._id } }, ["poster"]),
                set(at, ["posterTime"]),
            ]);
        } catch (err) {
            setCaptureError(err instanceof Error ? err.message : String(err));
        } finally {
            setCapturing(false);
        }
    };

    const posterRef = value?.poster?.asset?._ref;
    const coverSrc = posterRef
        ? imageUrl.image(posterRef).width(320).auto("format").url()
        : guid
          ? bunnyPoster(guid)
          : null;

    return (
        <Stack gap={3}>
            <TextInput
                value={draft}
                readOnly={readOnly}
                placeholder="Paste a Bunny link, e.g. https://player.mediadelivery.net/play/…/<guid>"
                onChange={(e) => handlePaste(e.currentTarget.value)}
            />

            {draft.trim() && !extractGuid(draft) && (
                <Card padding={3} radius={2} tone="caution">
                    <Text size={1}>No Bunny guid in that link. Paste a player or embed link, or the guid itself.</Text>
                </Card>
            )}
            {status === "missing" && (
                <Card padding={3} radius={2} tone="critical">
                    <Text size={1}>
                        This video is not on the site&apos;s pull zone. It is probably in another Bunny library,
                        which would need its own zone.
                    </Text>
                </Card>
            )}
            {status === "blocked" && (
                <Card padding={3} radius={2} tone="critical">
                    <Text size={1}>
                        Bunny refused the request (403). Its hotlink protection rejects requests sent without a
                        Referer, so check that the Studio page&apos;s referrer policy still sends one.
                    </Text>
                </Card>
            )}
            {status === "error" && (
                <Card padding={3} radius={2} tone="caution">
                    <Text size={1}>Could not reach Bunny to check this video.</Text>
                </Card>
            )}

            {guid && status !== "missing" && status !== "blocked" && (
                <Card radius={2} border overflow="hidden">
                    <Box
                        tabIndex={0}
                        onKeyDown={handleKeyDown}
                        style={{ outline: "none", background: "black", lineHeight: 0 }}
                    >
                        {/* crossOrigin is what keeps the canvas untainted; the
                            zone's CORS allows any origin. A Referer is still
                            sent, which its hotlink protection requires. */}
                        <video
                            key={guid}
                            ref={videoRef}
                            src={bunnyMp4(guid)}
                            crossOrigin="anonymous"
                            muted
                            playsInline
                            preload="auto"
                            onClick={togglePlay}
                            onLoadedMetadata={(e) => {
                                setDuration(e.currentTarget.duration);
                                if (value?.posterTime) e.currentTarget.currentTime = value.posterTime;
                            }}
                            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                            onSeeked={(e) => setTime(e.currentTarget.currentTime)}
                            onPlay={() => setPlaying(true)}
                            onPause={() => setPlaying(false)}
                            style={{ width: "100%", height: "auto", cursor: "pointer" }}
                        />
                    </Box>

                    <Stack padding={3} gap={3}>
                        <input
                            type="range"
                            aria-label="Scrub"
                            min={0}
                            max={duration || 0}
                            step={0.001}
                            value={time}
                            disabled={!duration}
                            onChange={(e) => {
                                videoRef.current?.pause();
                                seek(Number(e.currentTarget.value));
                            }}
                            style={{ width: "100%" }}
                        />
                        <Flex align="center" gap={2} wrap="wrap">
                            <Button
                                mode="ghost"
                                icon={playing ? PauseIcon : PlayIcon}
                                aria-label={playing ? "Pause" : "Play"}
                                onClick={togglePlay}
                                disabled={!duration}
                            />
                            <Button
                                mode="ghost"
                                icon={ChevronLeftIcon}
                                aria-label="Previous frame"
                                onClick={() => { videoRef.current?.pause(); seek(time - FRAME); }}
                                disabled={!duration}
                            />
                            <Button
                                mode="ghost"
                                icon={ChevronRightIcon}
                                aria-label="Next frame"
                                onClick={() => { videoRef.current?.pause(); seek(time + FRAME); }}
                                disabled={!duration}
                            />
                            <Text size={1} muted style={{ fontVariantNumeric: "tabular-nums" }}>
                                {formatTime(time)} / {formatTime(duration)}
                            </Text>
                            <Box flex={1} />
                            <Button
                                tone="primary"
                                icon={ImageIcon}
                                text="Use this frame as cover"
                                loading={capturing}
                                disabled={readOnly || !duration}
                                onClick={captureFrame}
                            />
                        </Flex>
                        <Text size={0} muted>
                            Click the video to play or pause. ← → step one frame, with shift one second.
                        </Text>
                        {captureError && (
                            <Card padding={3} radius={2} tone="critical">
                                <Text size={1}>Could not capture the frame: {captureError}</Text>
                            </Card>
                        )}
                    </Stack>
                </Card>
            )}

            {guid && coverSrc && (
                <Card padding={2} radius={2} border>
                    <Flex align="center" gap={3}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- Studio UI, not the site */}
                        <img
                            src={coverSrc}
                            alt=""
                            style={{ width: 112, aspectRatio: "7 / 5", objectFit: "cover", borderRadius: 3, display: "block" }}
                        />
                        <Stack gap={2} flex={1}>
                            <Text size={1} weight="medium">Cover</Text>
                            <Text size={1} muted>
                                {posterRef && value?.posterTime != null
                                    ? `Frame at ${formatTime(value.posterTime)}. Playback starts here.`
                                    : "Bunny's generated thumbnail. Playback starts at 0, so the card cuts when it starts."}
                            </Text>
                        </Stack>
                        {posterRef && (
                            <Flex gap={2}>
                                <Button
                                    mode="bleed"
                                    text="Show"
                                    onClick={() => { videoRef.current?.pause(); seek(value?.posterTime ?? 0); }}
                                />
                                <Button
                                    mode="bleed"
                                    tone="critical"
                                    icon={ResetIcon}
                                    text="Reset"
                                    disabled={readOnly}
                                    onClick={() => onChange([unset(["poster"]), unset(["posterTime"])])}
                                />
                            </Flex>
                        )}
                    </Flex>
                </Card>
            )}
        </Stack>
    );
}
