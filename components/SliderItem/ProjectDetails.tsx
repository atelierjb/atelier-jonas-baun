import Field from "../ui/Field";
import Tag from "../ui/Tag";
import TagList from "../ui/TagList";
import TextLink from "../ui/TextLink";
import { ExternalLinkIcon } from "../ui/icons";
import type { Project } from "./types";

/**
 * The text side of an open card: title, deliverables, collaborator, stack,
 * mentions, link.
 *
 * Pure composition of `ui/` primitives — no styling of its own beyond position.
 * Every block is a `Field`, every chip a `Tag`, so a change to the label
 * treatment lands here and in the info panel at once.
 *
 * Every section is optional and guarded: the JSON carries different fields per
 * project, and a missing one must render nothing rather than an empty label.
 */
export default function ProjectDetails({
    ref,
    project,
    isOpen,
}: {
    ref?: React.Ref<HTMLDivElement>;
    project: Project;
    isOpen: boolean;
}) {
    return (
        <div
            ref={ref}
            className={`col-span-1 col-start-1 row-span-1 row-start-2 md:row-start-1 md:col-span-2 md:col-start-2 h-full w-[95%] md:w-[90%] -mt-[1px] text-foreground text-body flex flex-col gap-4 ${!isOpen ? "opacity-0" : ""}`}
        >
            <div className="flex flex-col gap-4">
                <Field label="Project" density="compact">
                    <p className="flex gap-2 leading-none select-none">
                        {project.title}
                    </p>
                </Field>

                <Field label="Deliverables" density="compact">
                    <TagList>
                        {project.tags.role.map((role, i) => (
                            <Tag key={i}>{role}</Tag>
                        ))}
                    </TagList>
                </Field>

                {project.collaborator?.title &&
                    project.collaborator.name &&
                    project.collaborator.url && (
                        <Field label={project.collaborator.title} density="compact">
                            <TextLink href={project.collaborator.url}>
                                <p className="flex gap-2 leading-none select-none">
                                    {project.collaborator.name}
                                </p>
                            </TextLink>
                        </Field>
                    )}

                {project.tags.stack.length > 0 && (
                    <Field label="Stack" density="compact" className="hidden sm:flex">
                        <TagList>
                            {project.tags.stack.map((stack, i) => (
                                <Tag key={i}>{stack}</Tag>
                            ))}
                        </TagList>
                    </Field>
                )}

                {project.features?.length > 0 && (
                    <Field label="Featured on" density="compact">
                        <TagList>
                            {project.features.map((feature, i) => (
                                <Tag key={i} href={feature.url}>
                                    {feature.name}
                                </Tag>
                            ))}
                        </TagList>
                    </Field>
                )}
            </div>

            {project.link?.url && project.link.text && (
                <Field
                    label="Link"
                    density="compact"
                    className="col-start-2 h-full justify-end"
                >
                    <TextLink href={project.link.url}>
                        <div className="flex justify-center items-center w-fit h-fit gap-1 cursor-pointer">
                            <ExternalLinkIcon />
                            <p className="leading-none">{project.link.text}</p>
                        </div>
                    </TextLink>
                </Field>
            )}
        </div>
    );
}
