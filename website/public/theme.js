(function () {
  let value;
  try {
    value = localStorage.getItem("pn-theme");
  } catch {}
  const dark = value
    ? value === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]").content = dark
    ? "#100f20"
    : "#fbfaff";
})();
