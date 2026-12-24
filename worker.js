// Shows projects that live in their own repositories under dimitar.ee/<project>/.
// The pages come from GitHub Pages, so a push to a project's repository updates it here too.
// To add a project: publish it with GitHub Pages and add its repository name to this list.
const PROJECTS = ["bg-asset-declarations", "chess-challenge", "sister-cities-map"];
const UPSTREAM = "https://healta.github.io";

export default {
    async fetch(request) {
        const url = new URL(request.url);
        if (!PROJECTS.includes(url.pathname.split("/")[1])) {
            return new Response("Page not found", { status: 404 });
        }

        const upstream = await fetch(new Request(UPSTREAM + url.pathname + url.search, request));

        // GitHub redirects /project to /project/ with its own address; keep visitors on this one.
        const location = upstream.headers.get("Location");
        if (!location) return upstream;
        const response = new Response(upstream.body, upstream);
        response.headers.set("Location", location.replace(/^https?:\/\/healta\.github\.io/, ""));
        return response;
    },
};
