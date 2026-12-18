import type { PointerEffectsConfig } from "../../types/config";

type Period = "dawn" | "day" | "sunset" | "night";

interface Point {
	x: number;
	y: number;
	vx: number;
	vy: number;
}

interface Burst {
	x: number;
	y: number;
	angle: number;
	speed: number;
	r: number;
	color: string;
	age: number;
}

const NOTES = ["♪", "♫", "♩", "♬", "♭"] as const;
const HEX = "89ABCDEF";
const DARK_RGB: Record<Period, string> = {
	dawn: "248, 210, 232",
	day: "235, 248, 255",
	sunset: "255, 216, 156",
	night: "206, 226, 255",
};
const LIGHT_RGB: Record<Period, string> = {
	dawn: "184, 108, 164",
	day: "64, 146, 216",
	sunset: "218, 126, 68",
	night: "88, 124, 198",
};

let initialized = false;

function resolvePeriod(hour: number): Period {
	if (hour < 5 || hour >= 20) return "night";
	if (hour < 8) return "dawn";
	if (hour < 17) return "day";
	return "sunset";
}

function accentColor(dark: boolean): string {
	if (!dark) {
		return `hsl(${Math.floor(Math.random() * 360)} 78% 50%)`;
	}
	let out = "#";
	for (let i = 0; i < 6; i++) {
		out += HEX[Math.floor(Math.random() * 8)];
	}
	return out;
}

function initEffects(config: PointerEffectsConfig): void {
	const nestEnabled = config.nest;
	const clickEnabled = config.click;
	const fineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
	const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

	let mounted = false;
	let fx: HTMLDivElement | null = null;
	let canvas: HTMLCanvasElement | null = null;
	let ctx: CanvasRenderingContext2D | null = null;
	let resizeObserver: ResizeObserver | null = null;
	let themeObserver: MutationObserver | null = null;

	let cw = 0;
	let ch = 0;
	let rafId = 0;
	let periodTimer = 0;
	let lastTime = 0;
	let pointerActive = false;
	let pointerX = 0;
	let pointerY = 0;
	let noteCursor = 0;
	let isDark = document.documentElement.classList.contains("dark");
	let activePeriod = resolvePeriod(new Date().getHours());

	let points: Point[] = [];
	let bursts: Burst[] = [];

	function syncPoints(): void {
		if (!nestEnabled || !cw || !ch) return;
		const target = Math.min(75, Math.max(36, Math.round((cw * ch) / 22000)));
		for (const p of points) {
			if (p.x > cw) p.x = Math.random() * cw;
			if (p.y > ch) p.y = Math.random() * ch;
		}
		while (points.length < target) {
			points.push({
				x: Math.random() * cw,
				y: Math.random() * ch,
				vx: (Math.random() * 2 - 1) * 0.65,
				vy: (Math.random() * 2 - 1) * 0.65,
			});
		}
		if (points.length > target) {
			points.length = target;
		}
	}

	function resize(): void {
		if (!canvas || !ctx) return;
		const rect = canvas.getBoundingClientRect();
		cw = rect.width || window.innerWidth;
		ch = rect.height || window.innerHeight;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.max(1, Math.round(cw * dpr));
		canvas.height = Math.max(1, Math.round(ch * dpr));
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		syncPoints();
	}

	function stopRaf(): void {
		if (rafId) {
			cancelAnimationFrame(rafId);
			rafId = 0;
		}
		lastTime = 0;
	}

	function ensureRaf(): void {
		if (!mounted || document.hidden || rafId) return;
		if (!nestEnabled && !bursts.length) return;
		rafId = requestAnimationFrame(tick);
	}

	function schedulePeriodRefresh(): void {
		window.clearTimeout(periodTimer);
		if (!mounted || document.hidden) return;
		const now = new Date();
		activePeriod = resolvePeriod(now.getHours());
		periodTimer = window.setTimeout(
			schedulePeriodRefresh,
			60000 - (now.getTime() % 60000),
		);
	}

	function tick(now: number): void {
		rafId = 0;
		if (!mounted || document.hidden || !ctx) return;
		const step = lastTime ? Math.min(now - lastTime, 50) / 16.67 : 1;
		lastTime = now;

		ctx.clearRect(0, 0, cw, ch);

		if (nestEnabled) {
			const palette = isDark ? DARK_RGB : LIGHT_RGB;
			const rgb = palette[activePeriod];
			const pointAlpha = isDark ? "0.55" : "0.62";
			const pairScale = isDark ? 0.36 : 0.42;
			const pointerScale = isDark ? 0.58 : 0.68;

			for (const p of points) {
				p.x += p.vx * step;
				p.y += p.vy * step;
				if (p.x < 0) {
					p.x = 0;
					p.vx = Math.abs(p.vx);
				} else if (p.x > cw) {
					p.x = cw;
					p.vx = -Math.abs(p.vx);
				}
				if (p.y < 0) {
					p.y = 0;
					p.vy = Math.abs(p.vy);
				} else if (p.y > ch) {
					p.y = ch;
					p.vy = -Math.abs(p.vy);
				}

				if (pointerActive) {
					const dx = pointerX - p.x;
					const dy = pointerY - p.y;
					const distSq = dx * dx + dy * dy;
					if (distSq < 20000) {
						if (distSq >= 10000) {
							p.x += dx * 0.025 * step;
							p.y += dy * 0.025 * step;
						}
						const ratio = (20000 - distSq) / 20000;
						ctx.beginPath();
						ctx.lineWidth = Math.max(0.45, ratio * 1.1);
						ctx.strokeStyle = `rgba(${rgb}, ${(ratio * pointerScale).toFixed(3)})`;
						ctx.moveTo(p.x, p.y);
						ctx.lineTo(pointerX, pointerY);
						ctx.stroke();
					}
				}
			}

			ctx.fillStyle = `rgba(${rgb}, ${pointAlpha})`;
			for (let i = 0; i < points.length; i++) {
				const p = points[i];
				ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
				for (let j = i + 1; j < points.length; j++) {
					const q = points[j];
					const dx = p.x - q.x;
					const dy = p.y - q.y;
					const distSq = dx * dx + dy * dy;
					if (distSq < 6400) {
						const ratio = (6400 - distSq) / 6400;
						ctx.beginPath();
						ctx.lineWidth = Math.max(0.4, ratio * 0.75);
						ctx.strokeStyle = `rgba(${rgb}, ${(ratio * pairScale).toFixed(3)})`;
						ctx.moveTo(p.x, p.y);
						ctx.lineTo(q.x, q.y);
						ctx.stroke();
					}
				}
			}
		}

		if (bursts.length) {
			const next: Burst[] = [];
			for (const b of bursts) {
				b.x += Math.sin(b.angle) * b.speed * step;
				b.y += (Math.cos(b.angle) * b.speed + b.age * 0.28) * step;
				b.age += step;
				if (b.age >= 56 || b.x < -10 || b.x > cw + 10 || b.y > ch + 10) {
					continue;
				}
				const alpha = b.age > 34 ? Math.max(0, 1 - (b.age - 34) / 22) : 1;
				ctx.globalAlpha = alpha;
				ctx.fillStyle = b.color;
				ctx.beginPath();
				ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
				ctx.fill();
				next.push(b);
			}
			ctx.globalAlpha = 1;
			bursts = next;
		}

		if (nestEnabled || bursts.length) {
			rafId = requestAnimationFrame(tick);
		} else {
			lastTime = 0;
		}
	}

	function onPointerMove(event: PointerEvent): void {
		if (
			event.pointerType &&
			event.pointerType !== "mouse" &&
			event.pointerType !== "pen"
		) {
			return;
		}
		pointerActive = true;
		pointerX = event.clientX;
		pointerY = event.clientY;
		ensureRaf();
	}

	function onPointerLeave(): void {
		pointerActive = false;
	}

	function onPointerDown(event: PointerEvent): void {
		if (!clickEnabled || !fx) return;
		if (
			event.pointerType &&
			event.pointerType !== "mouse" &&
			event.pointerType !== "pen"
		) {
			return;
		}
		if (event.button !== 0) return;

		const x = event.clientX;
		const y = event.clientY;

		for (let i = 0; i < 12; i++) {
			bursts.push({
				x,
				y,
				angle: Math.PI + (Math.random() * 2 - 1),
				speed: 1.4 + Math.random() * 4.2,
				r: 2 + Math.random() * 1.2,
				color: accentColor(isDark),
				age: 0,
			});
		}
		if (bursts.length > 120) {
			bursts.splice(0, bursts.length - 120);
		}

		const notes = fx.querySelectorAll(".cursor-note");
		for (let i = 0; i <= notes.length - 12; i++) {
			notes[i].remove();
		}
		const note = document.createElement("span");
		note.className = "cursor-note";
		note.textContent = NOTES[noteCursor];
		noteCursor = (noteCursor + 1) % NOTES.length;
		note.style.color = accentColor(isDark);
		note.style.setProperty("--nx", `${x}px`);
		note.style.setProperty("--ny", `${y}px`);
		note.addEventListener("animationend", () => note.remove(), { once: true });
		fx.append(note);

		ensureRaf();
	}

	function onVisibilityChange(): void {
		if (document.hidden) {
			window.clearTimeout(periodTimer);
			stopRaf();
		} else {
			schedulePeriodRefresh();
			ensureRaf();
		}
	}

	function mount(): void {
		if (mounted || !document.body) return;
		mounted = true;
		isDark = document.documentElement.classList.contains("dark");

		fx = document.createElement("div");
		fx.className = "cursor-fx";
		fx.setAttribute("aria-hidden", "true");
		fx.style.setProperty("--pointer-fx-z", String(config.zIndex ?? 100));

		canvas = document.createElement("canvas");
		canvas.className = "cursor-canvas";
		fx.append(canvas);
		document.body.append(fx);

		ctx = canvas.getContext("2d");
		if (!ctx) {
			unmount();
			return;
		}

		resize();
		if (typeof ResizeObserver !== "undefined") {
			resizeObserver = new ResizeObserver(resize);
			resizeObserver.observe(canvas);
		} else {
			window.addEventListener("resize", resize, { passive: true });
		}

		themeObserver = new MutationObserver(() => {
			isDark = document.documentElement.classList.contains("dark");
		});
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class"],
		});

		if (nestEnabled) {
			window.addEventListener("pointermove", onPointerMove, { passive: true });
			document.documentElement.addEventListener(
				"pointerleave",
				onPointerLeave,
				{ passive: true },
			);
			window.addEventListener("blur", onPointerLeave);
		}
		if (clickEnabled) {
			window.addEventListener("pointerdown", onPointerDown, { passive: true });
		}
		document.addEventListener("visibilitychange", onVisibilityChange);
		schedulePeriodRefresh();
		ensureRaf();
	}

	function unmount(): void {
		if (!mounted) return;
		mounted = false;
		window.clearTimeout(periodTimer);
		stopRaf();
		resizeObserver?.disconnect();
		resizeObserver = null;
		themeObserver?.disconnect();
		themeObserver = null;
		window.removeEventListener("resize", resize);
		window.removeEventListener("pointermove", onPointerMove);
		document.documentElement.removeEventListener(
			"pointerleave",
			onPointerLeave,
		);
		window.removeEventListener("blur", onPointerLeave);
		window.removeEventListener("pointerdown", onPointerDown);
		document.removeEventListener("visibilitychange", onVisibilityChange);
		fx?.remove();
		fx = null;
		canvas = null;
		ctx = null;
		points = [];
		bursts = [];
		pointerActive = false;
	}

	function sync(): void {
		if (fineQuery.matches && !reduceQuery.matches) {
			mount();
		} else {
			unmount();
		}
	}

	fineQuery.addEventListener("change", sync);
	reduceQuery.addEventListener("change", sync);
	sync();
}

export function setupPointerEffectsOnDOMReady(
	config?: PointerEffectsConfig,
): void {
	if (initialized || !config || !config.enable) return;
	if (!config.nest && !config.click) return;
	initialized = true;

	const start = () => {
		initEffects(config);
	};
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", start, { once: true });
	} else {
		start();
	}
}
