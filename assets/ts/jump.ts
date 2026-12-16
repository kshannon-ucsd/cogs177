// "Jump to this week" on the home page.
// Finds the week that holds today, marks it with data-current="true", points #jump-to-week at it,
// and scrolls there smoothly on click. It never scrolls by itself on load.
// Today is the browser's local date, or ?today=YYYY-MM-DD from the URL (for tests and previews).
// The weeks come from the page: <section data-week data-start="YYYY-MM-DD" data-end="YYYY-MM-DD">,
// where data-end is the next week's start. ISO dates compare correctly as strings.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function localToday(): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function today(): string {
  const param = new URLSearchParams(window.location.search).get("today");
  return param !== null && ISO_DATE.test(param) ? param : localToday();
}

// The first week that hasn't ended yet: the week holding today, week 1 before the term,
// or the next week during a break. After the last week, the last week.
function currentWeek(weeks: HTMLElement[], day: string): HTMLElement | undefined {
  return weeks.find((w) => day < (w.dataset.end ?? "")) ?? weeks[weeks.length - 1];
}

function scrollToWeek(week: HTMLElement): void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  week.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${week.id}`);
}

function init(): void {
  const weeks = Array.from(document.querySelectorAll<HTMLElement>("section[data-week]"));
  const week = currentWeek(weeks, today());
  if (week === undefined) return;

  week.dataset.current = "true";
  week.querySelector("[data-this-week]")?.removeAttribute("hidden");

  const jump = document.getElementById("jump-to-week");
  if (jump !== null) {
    jump.setAttribute("href", `#${week.id}`);
    jump.addEventListener("click", (event) => {
      event.preventDefault();
      scrollToWeek(week);
    });
  }

  // Links not posted yet point at "#"; don't let them throw the reader back to the top.
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest('a[data-link][href="#"]') !== null) {
      event.preventDefault();
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
