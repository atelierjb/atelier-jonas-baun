export default function Nav() {

    return (
        <header className="fixed top-0 left-0 right-0 z-50 flex flex-col p-5 gap-5">
            <div className="text-sm/[1.3] tracking-[-0.01em] max-w-[275px] gap-5">
                <h1>Jonas Baun is a designer and developer, who thrives at the intersection of design and technology.</h1>
            </div>
            <div className="flex flex-col gap-y-1">
                <p className="text-sm/[1] tracking-[-0.01em]">
                    Questions? Feel free to reach out on:
                </p>
                <a href="mailto:atelier@jonasbaun.com" className="text-sm/[1] tracking-[-0.01em] cursor-pointer text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors duration-300 w-fit">
                    atelier@jonasbaun.com
                </a>
            </div>
        </header>
    )
}
