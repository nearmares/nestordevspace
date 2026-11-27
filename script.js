// ---------------------------------------------------------------------------
// Wavy-lines hero background (preview only) — replaces the particle canvas.
// Adapted from CodePen "Wavy Lines / SVG version / Multiple paths"
// (https://codepen.io/wodniack/pen/abeMZXQ): a grid of thin SVG lines that
// ripple on their own and bend away from the mouse like strings, springing
// back with tension + friction. Line colour is CSS (a-waves .a__line), so a
// theme toggle recolours the waves with no JS work.
// Gates: never with reduced motion (CSS hides the element too, so no
// animation loop ever starts then). Desktop (fine pointer): mouse bends
// the lines. Touch/phones (coarse pointer): the Perlin ripple runs on its
// own and a finger drag bends the lines; mouse listeners are not attached.
// ---------------------------------------------------------------------------

// Seeded 2D Perlin noise. The pen's Noise class lives in a separate CodePen
// JS asset that the pen page does not expose, so this is a small from-scratch
// implementation with the same `perlin2(x, y)` interface the waves code
// calls — no external CDN, no random-sine hack. mulberry32 seeds the
// permutation table, so the pattern is stable for a given load.
function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

class Noise {
    constructor(seed) {
        const rand = mulberry32(typeof seed === 'number' ? seed : Math.floor(Math.random() * 4294967296));
        const p = new Uint8Array(256);
        for (let i = 0; i < 256; i++) p[i] = i;
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
        }
        this.perm = new Uint8Array(512);
        for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    }

    perlin2(x, y) {
        const perm = this.perm;
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;
        x -= Math.floor(x);
        y -= Math.floor(y);
        const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
        const lerp = (a, b, t) => a + t * (b - a);
        // 8 gradient directions for 2D, picked by the low 3 bits of the hash.
        const grad = (h, gx, gy) => {
            switch (h & 7) {
                case 0: return gx + gy;
                case 1: return -gx + gy;
                case 2: return gx - gy;
                case 3: return -gx - gy;
                case 4: return gx;
                case 5: return -gx;
                case 6: return gy;
                default: return -gy;
            }
        };
        const u = fade(x);
        const v = fade(y);
        const aa = perm[X + perm[Y]];
        const ab = perm[X + perm[Y + 1]];
        const ba = perm[X + 1 + perm[Y]];
        const bb = perm[X + 1 + perm[Y + 1]];
        return lerp(
            lerp(grad(aa, x, y), grad(ba, x - 1, y), u),
            lerp(grad(ab, x, y - 1), grad(bb, x - 1, y - 1), u),
            v
        );
    }
}

class AWaves extends HTMLElement {

    /**
     * Init
     */
    connectedCallback() {
        // Gate: reduced motion only — the animation never starts then.
        // (CSS hides the element in that case too.) Fine pointers get the
        // mouse-drag effect; coarse pointers (phones/tablets) get the same
        // Perlin ripple running on its own, plus finger-drag bending.
        this.finePointer = window.matchMedia('(pointer: fine)').matches
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }

        // Elements
        this.svg = this.querySelector('.js-svg')

        // Properties
        this.mouse = {
            x: -10,
            y: 0,
            lx: 0,
            ly: 0,
            sx: 0,
            sy: 0,
            v: 0,
            vs: 0,
            a: 0,
            set: false,
        }

        this.lines = []
        this.paths = []
        this.rafId = undefined
        this.noise = new Noise(Math.random())

        // Init
        this.setSize()
        this.setLines()
        this.bindEvents()

        // RAF
        this.rafId = requestAnimationFrame(this.tick.bind(this))

        // Pause while the tab is hidden, resume on return — same behaviour
        // the old particle animation had.
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                cancelAnimationFrame(this.rafId)
                this.rafId = undefined
            } else if (this.rafId === undefined) {
                this.rafId = requestAnimationFrame(this.tick.bind(this))
            }
        })
    }

    /**
     * Bind events
     */
    bindEvents() {
        window.addEventListener('resize', this.onResize.bind(this))
        // Mouse drag only exists where a mouse exists; on touch devices
        // there is no mousemove to listen for, so skip it entirely.
        if (this.finePointer) {
            window.addEventListener('mousemove', this.onMouseMove.bind(this))
        }
        // Finger drag bends the lines. Bound on window (not on <a-waves>,
        // which has pointer-events: none and would never receive the touch)
        // and passive, so it never blocks page scrolling.
        window.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: true })
    }

    /**
     * Resize handler
     */
    onResize() {
        this.setSize()
        this.setLines()
    }

    /**
     * Mouse handler
     */
    onMouseMove(e) {
        this.updateMousePosition(e.pageX, e.pageY)
    }

    /**
     * Touch handler
     */
    onTouchMove(e) {
        // No preventDefault: the listener is passive and the hero must keep
        // scrolling normally on phones — the finger just bends the lines
        // as it moves.
        const touch = e.touches[0]
        this.updateMousePosition(touch.clientX, touch.clientY)
    }

    /**
     * Update mouse position
     */
    updateMousePosition(x, y) {
        const { mouse } = this
        mouse.x = x - this.bounding.left
        mouse.y = y - this.bounding.top + window.scrollY
        if (!mouse.set) {
            mouse.sx = mouse.x
            mouse.sy = mouse.y
            mouse.lx = mouse.x
            mouse.ly = mouse.y
            mouse.set = true
        }
    }

    /**
     * Set size
     */
    setSize() {
        this.bounding = this.getBoundingClientRect()
        this.svg.style.width = `${this.bounding.width}px`
        this.svg.style.height = `${this.bounding.height}px`
    }

    /**
     * Set lines
     */
    setLines() {
        const { width, height } = this.bounding
        this.lines = []
        this.paths.forEach((path) => {
            path.remove()
        })
        this.paths = []

        // Narrow hero (phones, width < 768px): wider spacing, far fewer
        // paths/points per frame, so the animation stays cheap on battery.
        // Desktop widths keep the original 10/32 grid exactly. onResize
        // re-runs setLines, so crossing 768px rebuilds the grid.
        const narrow = width < 768
        const xGap = narrow ? 14 : 10
        const yGap = narrow ? 36 : 32
        const oWidth = width + 200
        const oHeight = height + 30
        const totalLines = Math.ceil(oWidth / xGap)
        const totalPoints = Math.ceil(oHeight / yGap)
        const xStart = (width - xGap * totalLines) / 2
        const yStart = (height - yGap * totalPoints) / 2

        for (let i = 0; i <= totalLines; i++) {
            const points = []
            for (let j = 0; j <= totalPoints; j++) {
                const point = {
                    x: xStart + xGap * i,
                    y: yStart + yGap * j,
                    wave: { x: 0, y: 0 },
                    cursor: { x: 0, y: 0, vx: 0, vy: 0 },
                }
                points.push(point)
            }

            // Create path
            const path = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'path'
            )
            path.classList.add('a__line')
            path.classList.add('js-line')
            this.svg.appendChild(path)
            this.paths.push(path)

            // Add points
            this.lines.push(points)
        }
    }

    /**
     * Move points
     */
    movePoints(time) {
        const { lines, mouse, noise } = this
        lines.forEach((points) => {
            points.forEach((p) => {
                // Wave movement
                const move =
                    noise.perlin2(
                        (p.x + time * 0.0125) * 0.002,
                        (p.y + time * 0.005) * 0.0015
                    ) * 12
                p.wave.x = Math.cos(move) * 32
                p.wave.y = Math.sin(move) * 16

                // Mouse effect
                const dx = p.x - mouse.sx
                const dy = p.y - mouse.sy
                const d = Math.hypot(dx, dy)
                const l = Math.max(175, mouse.vs)
                if (d < l) {
                    const s = 1 - d / l
                    const f = Math.cos(d * 0.001) * s
                    p.cursor.vx += Math.cos(mouse.a) * f * l * mouse.vs * 0.00065
                    p.cursor.vy += Math.sin(mouse.a) * f * l * mouse.vs * 0.00065
                }

                p.cursor.vx += (0 - p.cursor.x) * 0.005 // String tension
                p.cursor.vy += (0 - p.cursor.y) * 0.005
                p.cursor.vx *= 0.925 // Friction/duration
                p.cursor.vy *= 0.925
                p.cursor.x += p.cursor.vx * 2 // Strength
                p.cursor.y += p.cursor.vy * 2
                p.cursor.x = Math.min(100, Math.max(-100, p.cursor.x)) // Clamp movement
                p.cursor.y = Math.min(100, Math.max(-100, p.cursor.y))
            })
        })
    }

    /**
     * Get point coordinates with movement added
     */
    moved(point, withCursorForce = true) {
        const coords = {
            x: point.x + point.wave.x + (withCursorForce ? point.cursor.x : 0),
            y: point.y + point.wave.y + (withCursorForce ? point.cursor.y : 0),
        }
        // Round to 2 decimals
        coords.x = Math.round(coords.x * 10) / 10
        coords.y = Math.round(coords.y * 10) / 10
        return coords
    }

    /**
     * Draw lines
     */
    drawLines() {
        const { lines, moved, paths } = this
        lines.forEach((points, lIndex) => {
            let p1 = moved(points[0], false)
            let d = `M ${p1.x} ${p1.y}`
            points.forEach((p1, pIndex) => {
                const isLast = pIndex === points.length - 1
                p1 = moved(p1, !isLast)
                const p2 = moved(
                    points[pIndex + 1] || points[points.length - 1],
                    !isLast
                )
                d += `L ${p1.x} ${p1.y}`
            })
            paths[lIndex].setAttribute('d', d)
        })
    }

    /**
     * Tick
     */
    tick(time) {
        const { mouse } = this
        // Smooth mouse movement
        mouse.sx += (mouse.x - mouse.sx) * 0.1
        mouse.sy += (mouse.y - mouse.sy) * 0.1
        // Mouse velocity
        const dx = mouse.x - mouse.lx
        const dy = mouse.y - mouse.ly
        const d = Math.hypot(dx, dy)
        mouse.v = d
        mouse.vs += (d - mouse.vs) * 0.1
        mouse.vs = Math.min(100, mouse.vs)
        // Mouse last position
        mouse.lx = mouse.x
        mouse.ly = mouse.y
        // Mouse angle
        mouse.a = Math.atan2(dy, dx)
        // Animation
        this.style.setProperty('--x', `${mouse.sx}px`)
        this.style.setProperty('--y', `${mouse.sy}px`)
        this.movePoints(time)
        this.drawLines()
        this.rafId = requestAnimationFrame(this.tick.bind(this))
    }
}

customElements.define('a-waves', AWaves)

const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');

navToggle.addEventListener('click', () => {
    navToggle.classList.toggle('active');
    navLinks.classList.toggle('active');
});

document.querySelectorAll('.nav-links a').forEach(link => {
    link.addEventListener('click', () => {
        navToggle.classList.remove('active');
        navLinks.classList.remove('active');
    });
});

const navbar = document.querySelector('.navbar');

// Navbar scrolled state is a class, not an inline style: inline styles beat
// the [data-theme="light"] CSS rules, which is why the navbar kept its old
// theme until the next scroll after a toggle. With a class, the background
// comes from the theme variables and switches instantly.
function updateNavbarOnScroll() {
    if (!navbar) return;
    navbar.classList.toggle('scrolled', window.pageYOffset > 50);
}

window.addEventListener('scroll', updateNavbarOnScroll, { passive: true });
updateNavbarOnScroll();

// Theme toggle: light / dark, saved in localStorage, first visit follows
// the OS setting. The tiny inline script in <head> already applied the
// stored/OS theme before the CSS loaded (no flash); this just wires the
// button up. Language comes from <html lang>, not from a variable defined
// later in this file.
const themeToggle = document.getElementById('theme-toggle');
const THEME_KEY = 'nestordevspace-theme';

function themeLabel(theme) {
    const es = document.documentElement.lang === 'es';
    if (es) return theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
    return theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    updateNavbarOnScroll(); // navbar must switch theme immediately, no scroll needed
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* private mode */ }
    if (themeToggle) {
        themeToggle.textContent = theme === 'light' ? '☀' : '☾';
        themeToggle.setAttribute('aria-label', themeLabel(theme));
    }
}

if (themeToggle) {
    applyTheme(document.documentElement.dataset.theme || 'dark');
    themeToggle.addEventListener('click', () => {
        applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
    });
}

const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            
            if (entry.target.classList.contains('skills-container')) {
                animateSkills();
            }
        }
    });
}, observerOptions);

document.querySelectorAll('.about-content, .project-card, .skills-container, .contact-content, .timeline-item').forEach(el => {
    el.classList.add('fade-in');
    observer.observe(el);
});

// Journey timeline: the rail line fills as you scroll through it, and each
// node's dot fills in when its item reveals (see .timeline-item.visible).
const timeline = document.querySelector('.timeline');
const timelineProgress = document.querySelector('.timeline-progress');

function updateJourneyProgress() {
    if (!timeline || !timelineProgress) return;
    const rect = timeline.getBoundingClientRect();
    const span = rect.height - 16; // rail runs 8px in from top and bottom
    const passed = Math.min(Math.max((window.innerHeight * 0.75 - rect.top) / span, 0), 1);
    timelineProgress.style.height = `${passed * span}px`;
}

let journeyTicking = false;
window.addEventListener('scroll', () => {
    if (!journeyTicking) {
        journeyTicking = true;
        requestAnimationFrame(() => { updateJourneyProgress(); journeyTicking = false; });
    }
}, { passive: true });
window.addEventListener('resize', updateJourneyProgress);
updateJourneyProgress();

function animateSkills() {
    const skillBars = document.querySelectorAll('.skill-progress');
    skillBars.forEach((bar, index) => {
        setTimeout(() => {
            const progress = bar.dataset.progress;
            bar.style.width = `${progress}%`;
        }, index * 100);
    });
}

(function() {
    emailjs.init("fFkSlZSNITD7lgR3L");
})();

const RATE_LIMIT_KEY = 'contact_form_submissions';
const COOLDOWN_KEY = 'contact_form_cooldown';
const MAX_SUBMISSIONS_PER_HOUR = 3;
const COOLDOWN_MINUTES = 5;

const isEnglish = window.location.pathname.includes('index-en');
const i18n = {
    validationError: isEnglish ? 'Validation error.' : 'Error de validación.',
    rateLimit: isEnglish ? (remaining) => `Please wait ${remaining} minute(s) before sending another message.` : (remaining) => `Por favor espera ${remaining} minuto(s) antes de enviar otro mensaje.`,
    fillFields: isEnglish ? 'Please complete all fields correctly.' : 'Por favor completa todos los campos correctamente.',
    invalidEmail: isEnglish ? 'Please enter a valid email.' : 'Por favor ingresa un email válido.',
    sending: isEnglish ? 'Sending...' : 'Enviando...',
    sendButton: isEnglish ? 'Send Message' : 'Enviar Mensaje',
    success: isEnglish ? 'Message sent successfully!' : '¡Mensaje enviado correctamente!',
    error: isEnglish ? 'Error sending. Please try again.' : 'Error al enviar. Por favor intenta de nuevo.'
};

const contactForm = document.getElementById('contact-form');
const submitBtn = document.getElementById('submit-btn');

function getSubmissions() {
    const data = localStorage.getItem(RATE_LIMIT_KEY);
    if (!data) return [];
    const submissions = JSON.parse(data);
    return submissions.filter(time => Date.now() - time < 3600000);
}

function isRateLimited() {
    const submissions = getSubmissions();
    if (submissions.length >= MAX_SUBMISSIONS_PER_HOUR) {
        return true;
    }
    const cooldownEnd = localStorage.getItem(COOLDOWN_KEY);
    if (cooldownEnd && Date.now() < parseInt(cooldownEnd)) {
        return true;
    }
    return false;
}

function recordSubmission() {
    const submissions = getSubmissions();
    submissions.push(Date.now());
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(submissions));
    localStorage.setItem(COOLDOWN_KEY, (Date.now() + COOLDOWN_MINUTES * 60000).toString());
}

function getRemainingCooldown() {
    const cooldownEnd = localStorage.getItem(COOLDOWN_KEY);
    if (!cooldownEnd) return 0;
    const remaining = parseInt(cooldownEnd) - Date.now();
    return remaining > 0 ? Math.ceil(remaining / 60000) : 0;
}

contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const honeypot = contactForm.querySelector('[name="honeypot"]').value;
    if (honeypot) {
        showNotification(i18n.validationError, 'error');
        return;
    }
    
    if (isRateLimited()) {
        const remaining = getRemainingCooldown();
        showNotification(i18n.rateLimit(remaining), 'error');
        return;
    }
    
    const formData = new FormData(contactForm);
    const name = formData.get('name').trim();
    const email = formData.get('email').trim();
    const message = formData.get('message').trim();
    
    if (name.length < 2 || message.length < 10) {
        showNotification(i18n.fillFields, 'error');
        return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showNotification(i18n.invalidEmail, 'error');
        return;
    }
    
    submitBtn.disabled = true;
    submitBtn.textContent = i18n.sending;
    
    try {
        await emailjs.send("service_59inqsx", "template_5uil8ne", {
            from_name: name,
            from_email: email,
            message: message,
            to_email: "Nestor.marcano6@gmail.com"
        });
        
        recordSubmission();
        contactForm.reset();
        showNotification(i18n.success, 'success');
    } catch (error) {
        console.error('Error:', error);
        showNotification(i18n.error, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = i18n.sendButton;
    }
});

function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    const borderColor = type === 'success' ? '#4CAF50' : '#f44336';
    notification.style.cssText = `
        position: fixed;
        bottom: 2rem;
        right: 2rem;
        background: #0E2440;
        color: #D9CDB8;
        padding: 1rem 2rem;
        border-radius: 8px;
        border: 1px solid ${borderColor};
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        z-index: 10000;
        animation: fadeInUp 0.3s ease;
        font-family: 'Inter', sans-serif;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transform = 'translateY(20px)';
        notification.style.transition = 'all 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 4000);
}

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            const headerOffset = 80;
            const elementPosition = target.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
            
            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
        }
    });
});

const statNumbers = document.querySelectorAll('.stat-number');

const statsObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const target = entry.target;
            const finalValue = parseInt(target.textContent);
            animateNumber(target, 0, finalValue, 1500);
            statsObserver.unobserve(target);
        }
    });
}, { threshold: 0.5 });

statNumbers.forEach(num => statsObserver.observe(num));

function animateNumber(element, start, end, duration) {
    const startTime = performance.now();
    const suffix = element.textContent.includes('+') ? '+' : '';
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeOutQuart = 1 - Math.pow(1 - progress, 4);
        const current = Math.floor(start + (end - start) * easeOutQuart);
        
        element.textContent = current + suffix;
        
        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    
    requestAnimationFrame(update);
}

// Reduced motion: the waves never start (gated in AWaves.connectedCallback),
// so there is nothing to stop here.

const typewriterElement = document.querySelector('.typewriter');
// No .typewriter element exists in the pages; guard so this never throws.
// Text kept in sync with the hero title (Full-Stack, not Web Developer & Civil Engineer).
const text = isEnglish ? 'Full-Stack Developer | Python, Automation & Scraping' : 'Desarrollador Full-Stack | Python, Automatización y Scraping';
let charIndex = 0;

function typeWriter() {
    if (!typewriterElement) return;
    if (charIndex < text.length) {
        typewriterElement.textContent += text.charAt(charIndex);
        charIndex++;
        setTimeout(typeWriter, 80);
    }
}

setTimeout(typeWriter, 500);
