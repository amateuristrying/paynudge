import React, { useEffect, useState, useRef } from "react";
import { Sun, Moon } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
if (typeof document !== "undefined")
  gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);
const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export function ThemeSwitch() {
  const [dark, set] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.dataset.theme === "dark",
  );
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const system = () => {
      try {
        if (!localStorage.getItem("pn-theme")) apply(query.matches);
      } catch {}
    };
    const sync = () => set(document.documentElement.dataset.theme === "dark");
    query.addEventListener("change", system);
    window.addEventListener("pn-theme", sync);
    return () => {
      query.removeEventListener("change", system);
      window.removeEventListener("pn-theme", sync);
    };
  }, []);
  function apply(next) {
    const mode = next ? "dark" : "light";
    document.documentElement.dataset.theme = mode;
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute("content", next ? "#100f20" : "#fbfaff");
    window.dispatchEvent(new Event("pn-theme"));
  }
  const label = dark ? "Switch to day mode" : "Switch to night mode";
  return (
    <button
      type="button"
      className="themeSwitch"
      aria-label={label}
      title={label}
      onClick={(e) => {
        apply(!dark);
        try {
          localStorage.setItem("pn-theme", dark ? "light" : "dark");
        } catch {}
        if (!reduced()) {
          gsap.fromTo(
            e.currentTarget,
            { rotation: -110, scale: 0.64 },
            {
              rotation: 0,
              scale: 1,
              duration: 0.6,
              ease: "back.out(2.2)",
              overwrite: true,
            },
          );
          if (document.querySelector(".sky"))
            gsap.fromTo(
              ".sky",
              { opacity: 0.55 },
              {
                opacity: 1,
                duration: 0.7,
                overwrite: "auto",
                clearProps: "opacity",
              },
            );
        }
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function useFlight() {
  const scene = useRef(null);
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const q = gsap.utils.selector(scene);
        const timeline = gsap.timeline({
          defaults: { duration: 0.76, ease: "power3.out" },
        });
        if (window.scrollY < 150) {
          timeline
            .from(
              "header .logo, header nav a, header>.flex",
              { opacity: 0, y: -10, stagger: 0.045 },
              0,
            )
            .from(
              ".hero h1 > span, .hero h1 em",
              {
                y: 34,
                opacity: 0,
                rotateX: -20,
                stagger: 0.11,
                duration: 0.95,
              },
              0.07,
            )
            .from(
              ".hero p,.hero .actions,.hero small",
              { y: 17, opacity: 0, stagger: 0.08 },
              0.29,
            )
            .from(
              ".frame",
              { y: 50, opacity: 0, scale: 0.98, duration: 1 },
              0.39,
            );
        }
        q(".art g path").forEach((path, i) => {
          const length = path.getTotalLength();
          // A moving mask reveals each dashed trail while keeping the dashes intact.
          const mask = q(".trail-mask")[i];
          if (mask)
            timeline.fromTo(
              mask,
              { strokeDasharray: length, strokeDashoffset: length },
              { strokeDashoffset: 0, duration: 1.55, ease: "power2.inOut" },
              0,
            );
        });
        q(".art img").forEach((img, i) => {
          const sign = i ? 1 : -1;
          gsap.fromTo(
            img,
            { opacity: 0 },
            { opacity: i ? 1 : 0.83, duration: 0.45, delay: 0.1 },
          );
          gsap.to(img, {
            motionPath: {
              path: [
                { x: sign * 110, y: 100 },
                { x: sign * 58, y: 55 },
                { x: -sign * 6, y: 23 },
                { x: 0, y: 0 },
              ],
              curviness: 1.7,
            },
            duration: 1.52,
            ease: "power3.out",
            onComplete() {
              if (img.isConnected)
                gsap.to(img, {
                  y: i ? -13 : 10,
                  x: i ? 6 : -5,
                  rotation: i ? -9 : -10,
                  repeat: -1,
                  yoyo: true,
                  duration: 3.5 + i,
                  ease: "sine.inOut",
                });
            },
          });
        });
        gsap.to(".art>svg>path", {
          opacity: 0.28,
          scale: 0.64,
          transformOrigin: "50% 50%",
          stagger: 0.2,
          repeat: -1,
          yoyo: true,
          duration: 1.7,
          ease: "sine.inOut",
        });
        gsap.to(".sky", {
          yPercent: 13,
          ease: "none",
          scrollTrigger: {
            trigger: ".hero",
            start: "top top",
            end: "bottom top",
            scrub: 1,
          },
        });
        gsap.to(".art", {
          yPercent: -9,
          ease: "none",
          scrollTrigger: {
            trigger: ".hero",
            start: "top top",
            end: "bottom top",
            scrub: 0.8,
          },
        });
        gsap.from(".preview .stat", {
          y: 24,
          opacity: 0,
          stagger: 0.07,
          duration: 0.65,
          ease: "power3.out",
          scrollTrigger: { trigger: ".frame", start: "top 90%", once: true },
        });
        q(".preview .stat strong").forEach((el) => {
          const target = Number(el.innerText.replace(/[^0-9.]/g, "")),
            num = { value: 0 };
          const format = new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0,
          });
          gsap.to(num, {
            value: target,
            duration: 1.2,
            ease: "power3.out",
            onUpdate: () => (el.textContent = format.format(num.value)),
            scrollTrigger: { trigger: el, start: "top 96%", once: true },
          });
        });
        q(".spark path:last-child").forEach((path) => {
          const n = path.getTotalLength();
          gsap.fromTo(
            path,
            { strokeDasharray: n, strokeDashoffset: n },
            {
              strokeDashoffset: 0,
              duration: 1.25,
              scrollTrigger: { trigger: path, start: "top 96%", once: true },
            },
          );
        });
        q(".below section").forEach((section) => {
          const parts = section.querySelectorAll(
            ":scope>.kicker,:scope>h2,:scope>p,.step,.example,.features button,.plans article,details,.finalActions",
          );
          if (parts.length)
            gsap.from(parts, {
              opacity: 0,
              y: 24,
              duration: 0.7,
              stagger: 0.065,
              ease: "power3.out",
              scrollTrigger: { trigger: section, start: "top 92%", once: true },
            });
        });
        const endPlane = q(".lastPlane")[0];
        gsap.from(endPlane, {
          x: -180,
          y: 100,
          rotation: 15,
          scrollTrigger: {
            trigger: ".lastCall",
            start: "top 95%",
            end: "center 68%",
            scrub: 1,
          },
        });
        const disposers = [];
        // Follow the pointer slightly on desktop, independently of the scroll parallax.
        const art = q(".art")[0];
        if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          const tilt = gsap.quickTo(art, "x", {
            duration: 0.8,
            ease: "power3.out",
          });
          const move = (event) =>
            tilt((event.clientX / window.innerWidth - 0.5) * 20);
          window.addEventListener("pointermove", move);
          disposers.push(() => window.removeEventListener("pointermove", move));
        }
        q(".routeLine span").forEach((item, index) =>
          gsap.from(item, {
            scale: 0.9,
            y: 10,
            opacity: 0,
            delay: index * 0.16,
            duration: 0.55,
            ease: "back.out(1.6)",
            scrollTrigger: { trigger: item, start: "top 93%", once: true },
          }),
        );

        q(".btn,.features button").forEach((el) => {
          const icon = el.querySelector("svg:last-child");
          if (!icon) return;
          const enter = () =>
            gsap.to(icon, {
              x: 3,
              y: el.closest(".features") ? -3 : 0,
              duration: 0.22,
              overwrite: true,
            });
          const leave = () =>
            gsap.to(icon, {
              x: 0,
              y: 0,
              duration: 0.36,
              ease: "back.out(2)",
              overwrite: true,
            });
          el.addEventListener("pointerenter", enter);
          el.addEventListener("pointerleave", leave);
          disposers.push(() => {
            el.removeEventListener("pointerenter", enter);
            el.removeEventListener("pointerleave", leave);
          });
        });
        return () => {
          disposers.forEach((f) => f());
          gsap.killTweensOf(q(".art img"));
        };
      },
      scene,
    );
    return () => mm.revert();
  }, []);
  return scene;
}
export function useEntry(dependency, selector) {
  useEffect(() => {
    if (reduced() || !document.querySelector(selector)) return;
    const ctx = gsap.context(() =>
      gsap.from(selector, {
        y: 12,
        opacity: 0,
        stagger: 0.04,
        duration: 0.46,
        ease: "power3.out",
        clearProps: "opacity,transform",
      }),
    );
    return () => ctx.revert();
  }, [dependency]);
}
export function faqToggle(e) {
  if (reduced()) return;
  const d = e.currentTarget;
  if (d.open)
    gsap.fromTo(
      d.querySelector("p"),
      { opacity: 0, y: -6 },
      { opacity: 1, y: 0, duration: 0.3, overwrite: true },
    );
  ScrollTrigger.refresh();
}
