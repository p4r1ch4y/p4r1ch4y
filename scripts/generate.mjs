// Draws the profile cards and README.md from data/*.json.
// Images are embedded, because GitHub blocks external files inside an SVG.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));
const embed = async (name) => {
  const mime = name.endsWith(".png") ? "image/png" : "image/jpeg";
  const file = await readFile(new URL(`assets/source/${name}`, root));
  return `data:${mime};base64,${file.toString("base64")}`;
};
const profile = await read("data/profile.json");
const github = await read("data/github.json");
await mkdir(new URL("assets/profile/", root), { recursive: true });

const INK = "#14110d", PANEL = "#2a241c", CREAM = "#f7f0e3", MUTED = "#b5aa98";
const GOLD = "#f0b542", CORAL = "#f2785c", SAGE = "#8fcf9f", SKY = "#8ab8f5", PLUM = "#cdb0f2";
const SERIES = [GOLD, CORAL, SAGE, SKY, PLUM, "#8c8271"];

// Drawing helpers
const esc = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rect = (x, y, w, h, r, fill, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const text = (x, y, value, size, fill, cls = "", extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" class="${cls}" ${extra}>${esc(value)}</text>`;
const kicker = (x, y, value, fill = INK, size = 17) => text(x, y, value.toUpperCase(), size, fill, "k");
const image = (x, y, w, h, href, extra = "") =>
  `<image x="${x}" y="${y}" width="${w}" height="${h}" href="${href}" ${extra}/>`;
const star = (x, y, size, fill) =>
  `<path transform="translate(${x} ${y}) scale(${size / 20})" fill="${fill}" d="M0-20 5.9-8.1 19-6.2 9.5 3.1 11.8 16.2 0 10-11.8 16.2-9.5 3.1-19-6.2-5.9-8.1Z"/>`;
const wrap = (value, limit) =>
  value.split(" ").reduce((lines, word) => {
    const joined = `${lines.at(-1)} ${word}`;
    if (lines.length && joined.length <= limit) lines[lines.length - 1] = joined;
    else lines.push(word);
    return lines;
  }, []);
const paragraph = (x, y, value, limit, size, fill, leading = size * 1.4) =>
  wrap(value, limit).map((line, i) => text(x, y + i * leading, line, size, fill)).join("");

async function card({ name, w, h, alt, art, url, width = "100%" }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t">
<title id="t">${esc(alt)}</title>
<style>text{font-family:"Segoe UI",Helvetica,Arial,sans-serif}.b{font-weight:800;letter-spacing:-.03em}.s{font-weight:600}.k{font-family:ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace;font-weight:700;letter-spacing:.05em}.e{text-anchor:end}</style>
${art}
</svg>
`;
  await writeFile(new URL(`assets/profile/${name}.svg`, root), svg);
  const img = `<img src="./assets/profile/${name}.svg" width="${width}" alt="${esc(alt)}">`;
  return url ? `<a href="${esc(url)}">${img}</a>` : img;
}

async function yearCard() {
  const { days } = github;
  const total = days.reduce((sum, [, n]) => sum + n, 0);
  const active = days.filter(([, n]) => n).length;
  let run = 0, streak = 0;
  const months = new Map(), weekdays = Array(7).fill(0);
  for (const [date, n] of days) {
    run = n ? run + 1 : 0;
    streak = Math.max(streak, run);
    months.set(date.slice(0, 7), (months.get(date.slice(0, 7)) ?? 0) + n);
    weekdays[new Date(date).getUTCDay()] += n;
  }
  const bars = [...months].slice(-12);
  const peak = Math.max(1, ...bars.map(([, n]) => n));
  const topMonth = bars.find(([, n]) => n === peak)?.[0];
  const monthName = topMonth
    ? new Date(`${topMonth}-01`).toLocaleString("en", { month: "short", timeZone: "UTC" })
    : "n/a";
  const dayName = total
    ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][weekdays.indexOf(Math.max(...weekdays))]
    : "n/a";
  const stars = Object.values(github.stars).reduce((a, b) => a + b, 0);
  const asOf = days.at(-1)[0];

  const ranked = Object.entries(github.languages).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const languages = ranked.slice(0, 5);
  const other = ranked.slice(5).reduce((sum, [, n]) => sum + n, 0);
  if (other) languages.push(["Other", other]);
  const repoCount = languages.reduce((sum, [, n]) => sum + n, 0);
  const share = (n) => `${Math.round((100 * n) / repoCount)}%`;

  let x = 24;
  const segments = languages.map(([, n], i) => {
    const width = (792 * n) / repoCount;
    const part = rect(x, 648, width, 26, 0, SERIES[i]);
    x += width;
    return part;
  });
  const legend = languages.map(([name, n], i) => {
    const lx = 26 + (i % 3) * 266, ly = 708 + Math.floor(i / 3) * 32;
    return rect(lx, ly - 14, 16, 16, 5, SERIES[i]) + text(lx + 26, ly, `${name} ${share(n)}`, 19, CREAM);
  });

  const start = new Date(days[0][0]).getUTCDay();
  const busiest = Math.max(1, ...days.map(([, n]) => n));
  const cells = days.map(([, n], i) => {
    const slot = i + start;
    const opacity = n ? (0.4 + 0.6 * Math.min(1, Math.sqrt(n / busiest))).toFixed(2) : 1;
    return rect(24 + Math.floor(slot / 7) * 14.98, 806 + (slot % 7) * 15, 12, 12, 3, n ? GOLD : PANEL, `opacity="${opacity}"`);
  });

  const tile = (tx, w, fill, title, value) =>
    rect(tx, 420, w, 158, 28, fill) + kicker(tx + 24, 458, title) + text(tx + 22, 548, value, 72, INK, "b");

  return card({
    name: "year", w: 840, h: 960,
    alt: `${profile.name}, @${profile.user}. ${profile.tagline}. Last 12 months: ${total} contributions, ${streak}-day longest streak, best month ${monthName}, best weekday ${dayName}. ${stars} stars. Languages by repository: ${languages.map(([l, n]) => `${l} ${share(n)}`).join(", ")}. As of ${asOf}.`,
    art: [
      `<defs><clipPath id="a"><rect x="24" y="24" width="128" height="128" rx="30"/></clipPath><clipPath id="l"><rect x="24" y="648" width="792" height="26" rx="10"/></clipPath></defs>`,
      rect(0, 0, 840, 960, 30, INK),
      image(24, 24, 128, 128, await embed("avatar.jpg"), 'clip-path="url(#a)"'),
      text(174, 88, profile.name, 62, CREAM, "b"),
      text(178, 130, profile.tagline, 22, MUTED),
      rect(24, 178, 438, 226, 28, GOLD),
      kicker(48, 218, "Contributions"),
      text(44, 312, total.toLocaleString("en-US"), 96, INK, "b"),
      ...bars.map(([, n], i) => {
        const h = Math.max(5, Math.round((50 * n) / peak));
        return rect(48 + i * 33, 384 - h, 25, h, 4, INK, n === peak ? "" : 'opacity=".4"');
      }),
      rect(478, 178, 338, 226, 28, CORAL),
      kicker(502, 218, "Longest streak"),
      text(498, 312, streak, 96, INK, "b"),
      text(502, 344, streak === 1 ? "day" : "days in a row", 22, INK),
      ...Array.from({ length: 7 }, (_, i) =>
        rect(502 + i * 41, 362, 32, 22, 7, INK, i < streak ? "" : 'opacity=".25"')),
      tile(24, 260, SAGE, "Best month", monthName),
      tile(300, 244, SKY, "Best day", dayName),
      tile(560, 256, PLUM, "Stars", stars),
      star(780, 453, 17, INK),
      kicker(26, 624, "Languages", CREAM),
      text(814, 624, "Primary language by repository", 18, MUTED, "e"),
      `<g clip-path="url(#l)">${segments.join("")}</g>`,
      ...legend,
      kicker(26, 784, "Activity", CREAM),
      text(814, 784, `${active} active days`, 18, MUTED, "e"),
      ...cells,
      kicker(26, 936, "GitHub / last 12 months", MUTED, 14),
      text(814, 936, asOf, 15, MUTED, "e"),
    ].join("\n"),
  });
}

async function experienceCard() {
  const { featured, earlier } = profile.experience;
  const [lw, lh] = featured.logoSize;
  const logoWidth = 184;
  const h = 330 + earlier.length * 62;
  return card({
    name: "experience", w: 840, h, url: featured.url,
    alt: `Experience. ${[featured, ...earlier].map((j) => `${j.role}, ${j.organization}, ${j.period}`).join(". ")}. ${featured.description}`,
    art: [
      rect(0, 0, 840, h, 30, GOLD),
      kicker(32, 48, "Experience"),
      rect(32, 72, 232, 200, 26, "#ffffff"),
      image(56, 172 - (logoWidth * lh) / lw / 2, logoWidth, (logoWidth * lh) / lw, await embed(featured.logo)),
      text(290, 110, featured.role, 38, INK, "b"),
      text(292, 144, featured.organization, 21, INK, "s"),
      text(292, 174, featured.period, 19, INK),
      paragraph(292, 212, featured.description, 54, 20, INK),
      ...earlier.map((job, i) => {
        const y = 300 + i * 62;
        return rect(32, y, 776, 1.5, 0, INK, 'opacity=".25"') +
          text(32, y + 40, job.role, 24, INK, "b") +
          text(380, y + 40, job.organization, 20, INK) +
          text(808, y + 40, job.period, 19, INK, "e");
      }),
    ].join("\n"),
  });
}

async function educationCard() {
  const e = profile.education;
  const [lw, lh] = e.logoSize;
  const logoWidth = 168;
  const h = 264 + e.earlier.length * 62;
  return card({
    name: "education", w: 840, h, url: e.url,
    alt: `Education. ${e.degree}, ${e.detail}, ${e.organization}, ${e.period}. ${e.earlier.map((d) => `${d.degree}, ${d.organization}, ${d.period}.`).join(" ")}`,
    art: [
      rect(0, 0, 840, h, 30, SKY),
      rect(32, 32, 232, 200, 26, "#ffffff"),
      image(148 - logoWidth / 2, 132 - (logoWidth * lh) / lw / 2, logoWidth, (logoWidth * lh) / lw, await embed(e.logo)),
      kicker(292, 62, "Education"),
      text(290, 116, e.degree, 36, INK, "b"),
      text(292, 152, e.organization, 22, INK, "s"),
      text(292, 184, e.detail, 20, INK),
      text(292, 214, e.period, 19, INK),
      ...e.earlier.map((item, i) => {
        const y = 252 + i * 62;
        return rect(32, y, 776, 1.5, 0, INK, 'opacity=".25"') +
          text(32, y + 40, item.degree, 22, INK, "b") +
          text(380, y + 40, item.organization, 18, INK) +
          text(808, y + 40, item.period, 18, INK, "e");
      }),
    ].join("\n"),
  });
}

function toolkitCard() {
  const h = 176 + profile.toolkit.length * 38;
  return card({
    name: "toolkit", w: 840, h,
    alt: `${profile.headline}. ${profile.intro} ${profile.toolkit.map(([k, v]) => `${k}: ${v}`).join(". ")}.`,
    art: [
      rect(0, 0, 840, h, 30, INK),
      kicker(32, 48, "Toolkit", GOLD),
      text(30, 102, profile.headline, 48, CREAM, "b"),
      text(32, 140, profile.intro, 21, MUTED),
      ...profile.toolkit.map(([k, v], i) =>
        kicker(32, 188 + i * 38, k, PLUM, 16) + text(180, 188 + i * 38, v, 20, CREAM)),
    ].join("\n"),
  });
}

function projectCard(project, i) {
  const stars = github.stars[project.repo] ?? 0;
  const showStars = stars >= 10;
  return card({
    name: `project-${project.id}`, w: 412, h: 236, url: project.url, width: "49%",
    alt: `${project.name}. ${project.description} ${project.stack}.${showStars ? ` ${stars} stars.` : ""}`,
    art: [
      rect(0, 0, 412, 236, 28, [CORAL, SAGE, PLUM, SKY][i % 4]),
      text(24, 62, project.name, 38, INK, "b"),
      showStars ? star(338, 48, 12, INK) + text(388, 56, stars, 22, INK, "e s") : "",
      paragraph(26, 102, project.description, 38, 20, INK, 28),
      kicker(26, 210, project.stack, INK, 15),
      text(388, 212, "↗", 26, INK, "e"),
    ].join("\n"),
  });
}

function linkCard([id, title, url]) {
  return card({
    name: `link-${id}`, w: 270, h: 76, url, width: "32%", alt: title,
    art: rect(0, 0, 270, 76, 20, INK) + text(22, 46, title, 24, CREAM, "s") + text(248, 47, "↗", 26, GOLD, "e"),
  });
}

const sections = [
  await yearCard(),
  await experienceCard(),
  await educationCard(),
  await toolkitCard(),
  (await Promise.all(profile.projects.map(projectCard))).join("\n"),
  (await Promise.all(profile.links.map(linkCard))).join("\n"),
];
await writeFile(
  new URL("README.md", root),
  `<!-- Generated by scripts/generate.mjs. Edit data/profile.json instead. -->\n\n${sections.join("\n\n")}\n`,
);
