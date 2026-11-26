const canvas = document.getElementById('particles-canvas');
const ctx = canvas.getContext('2d');
let particles = [];
let animationId;

// Subtle hero reaction: particles drift gently toward the mouse.
// Desktop only (fine pointer), never on touch, never with reduced motion.
const mouse = { x: null, y: null };
const finePointer = window.matchMedia('(pointer: fine)').matches;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (finePointer && !reduceMotion) {
    window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
    document.addEventListener('mouseleave', () => { mouse.x = null; mouse.y = null; });
}

// Particle colours follow the current theme (data-theme on <html>).
function particlePalette() {
    return document.documentElement.dataset.theme === 'light'
        ? { a: '#A07D3C', b: '#1B2A4A', line: '160, 125, 60', maxOpacity: 0.35 }
        : { a: '#D9A577', b: '#D9CDB8', line: '217, 165, 119', maxOpacity: 0.6 };
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

class Particle {
    constructor() {
        this.reset();
    }
    
    reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.3;
        this.speedY = (Math.random() - 0.5) * 0.3;
        const palette = particlePalette();
        this.opacity = Math.random() * palette.maxOpacity + 0.08;
        this.color = Math.random() > 0.7 ? palette.a : palette.b;
    }
    
    update() {
        // Gentle pull toward the mouse when it is near — capped so the
        // drift stays slow and the particles never chase the cursor.
        if (mouse.x !== null && finePointer && !reduceMotion) {
            const dx = mouse.x - this.x;
            const dy = mouse.y - this.y;
            const d = Math.hypot(dx, dy);
            if (d > 0 && d < 160) {
                const pull = 0.012 * (1 - d / 160);
                this.speedX += (dx / d) * pull;
                this.speedY += (dy / d) * pull;
            }
        }
        const speed = Math.hypot(this.speedX, this.speedY);
        if (speed > 0.45) {
            this.speedX *= 0.45 / speed;
            this.speedY *= 0.45 / speed;
        }

        this.x += this.speedX;
        this.y += this.speedY;
        
        if (this.x < 0 || this.x > canvas.width) this.speedX *= -1;
        if (this.y < 0 || this.y > canvas.height) this.speedY *= -1;
    }
    
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.opacity;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

function initParticles() {
    particles = [];
    const particleCount = Math.floor((canvas.width * canvas.height) / 10000);
    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }
}

function connectParticles() {
    const maxDistance = 120;
    const line = particlePalette().line;
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < maxDistance) {
                ctx.beginPath();
                ctx.strokeStyle = `rgba(${line}, ${0.1 * (1 - distance / maxDistance)})`;
                ctx.lineWidth = 0.5;
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
            }
        }
    }
}

// Faint threads from the mouse to nearby particles — the visible part of
// the hero reaction. Very low alpha on purpose: it should feel like the
// particles notice you, not like a laser show.
function connectMouse() {
    if (mouse.x === null || !finePointer || reduceMotion) return;
    const line = particlePalette().line;
    particles.forEach(p => {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < 140) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(${line}, ${0.06 * (1 - d / 140)})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
        }
    });
}

function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    particles.forEach(particle => {
        particle.update();
        particle.draw();
    });
    
    connectParticles();
    connectMouse();
    animationId = requestAnimationFrame(animateParticles);
}

window.addEventListener('resize', () => {
    resizeCanvas();
    initParticles();
});

resizeCanvas();
initParticles();
animateParticles();

// Pause the particle animation while the tab is hidden, resume on return.
// (requestAnimationFrame is throttled in hidden tabs anyway; this stops the
// work entirely instead of letting frames queue up.)
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        cancelAnimationFrame(animationId);
        animationId = undefined;
    } else if (!animationId && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        animateParticles();
    }
});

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
let lastScroll = 0;

window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;
    const light = document.documentElement.dataset.theme === 'light';
    
    if (currentScroll > 50) {
        navbar.style.background = light ? 'rgba(248, 243, 232, 0.98)' : 'rgba(8, 18, 38, 0.98)';
        navbar.style.boxShadow = light ? '0 2px 20px rgba(27, 42, 74, 0.12)' : '0 2px 20px rgba(0, 0, 0, 0.3)';
    } else {
        navbar.style.background = light ? 'rgba(248, 243, 232, 0.9)' : 'rgba(8, 18, 38, 0.9)';
        navbar.style.boxShadow = 'none';
    }
    
    lastScroll = currentScroll;
});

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
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* private mode */ }
    if (themeToggle) {
        themeToggle.textContent = theme === 'light' ? '☀' : '☾';
        themeToggle.setAttribute('aria-label', themeLabel(theme));
    }
    initParticles(); // recolour particles for the new theme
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

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (prefersReducedMotion.matches) {
    cancelAnimationFrame(animationId);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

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
