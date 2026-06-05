import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initNovaOrb } from './js/nova-orb.js';
import { initServicesOrb } from './js/services-orb.js';
// dither-background handled by /framer-dither.js (loaded via <script> in index.html)
import { AuraNightSky } from './js/aura-night-sky.js';

gsap.registerPlugin(ScrollTrigger);

// ---------------------------------------------------------
// 1. PRELOADER
function initPreloader() {
  const preloader = document.getElementById('preloader');
  const appWrapper = document.getElementById('appWrapper');
  const counter = document.getElementById('preloaderCounter');
  const fill = document.getElementById('preloaderFill');
  const words = document.querySelectorAll('.preloader-word');

  if (!preloader || !appWrapper) return;

  // Initialize CSS overrides for the rotating setup
  gsap.set(words, { opacity: 0, y: 20, position: 'absolute' });
  gsap.set(fill, { transformOrigin: 'left', scaleX: 0 });

  const totalDuration = 1200; // Fast 1.2s counter limit
  const startTime = performance.now();

  // Sequence the three words: DOMINATE, OPERATE, SCALE
  const tl = gsap.timeline();
  if (words.length >= 3) {
    tl.to(words[0], { opacity: 1, y: 0, duration: 0.25, ease: "power3.out" })
      .to(words[0], { opacity: 0, y: -20, duration: 0.2, ease: "power3.in" }, 0.3) // Start exit at 0.3s
      .fromTo(words[1], { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.25, ease: "power3.out" }, 0.4)
      .to(words[1], { opacity: 0, y: -20, duration: 0.2, ease: "power3.in" }, 0.7) // Start exit at 0.7s
      .fromTo(words[2], { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.25, ease: "power3.out" }, 0.8);
  }

  // Handle counter and progress bar scaling via requestAnimationFrame
  function updateProgress(currentTime) {
    const elapsed = currentTime - startTime;
    let progress = Math.min((elapsed / totalDuration) * 100, 100);

    if (counter) counter.innerText = Math.round(progress).toString().padStart(3, '0');
    if (fill) fill.style.transform = `scaleX(${progress / 100})`;

    if (progress < 100) {
      requestAnimationFrame(updateProgress);
    } else {
      // Reached 100%. Very short timeout
      setTimeout(() => {
        gsap.to(preloader, {
          opacity: 0,
          duration: 0.4,
          ease: "power2.out",
          onComplete: () => {
            preloader.style.pointerEvents = 'none';
            preloader.style.display = 'none';
            document.body.style.overflow = 'auto';
            // Fades content in over 0.4s
            gsap.to(appWrapper, { opacity: 1, duration: 0.4, ease: "power2.out" });
            // Signal main sequence is ready for magnifier reveal
            document.dispatchEvent(new Event('preloaderComplete'));
          }
        });
      }, 50); // 50ms delay for snappiness
    }
  }
  
  requestAnimationFrame(updateProgress);
}

// ---------------------------------------------------------
// 2. CUSTOM CURSOR
function initCursor() {
  const dot = document.getElementById('cursorDot');
  const ring = document.getElementById('cursorRing');
  if (!dot || !ring) return;

  document.addEventListener('mousemove', (e) => {
    dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    gsap.to(ring, {
      x: e.clientX,
      y: e.clientY,
      duration: 0.15,
      ease: 'power2.out'
    });
    
    // Check if hovering an interactive element
    const target = e.target;
    const isInteractive = target.closest('a, button, .service-card, .btn, .mega-links a, .mega-view-all, .service-card, .nav-link, .accordion-trigger');

    if (isInteractive) {
      document.body.classList.add('cursor-hover');
    } else {
      document.body.classList.remove('cursor-hover');
    }
  });

  document.addEventListener('mousedown', () => {
    document.body.classList.add('cursor-active');
  });

  document.addEventListener('mouseup', () => {
    document.body.classList.remove('cursor-active');
  });

  // Handle cursor leaving the window
  document.addEventListener('mouseleave', () => {
    document.body.classList.remove('cursor-hover', 'cursor-active');
  });
}

// ---------------------------------------------------------
// 3. SCROLL REVEAL (Intersection Observer forwards and backwards)
function initScrollReveal() {
  const revealElements = document.querySelectorAll('.fade-surface, .fade-up, .stat-block, .service-card, .reveal, .anim-reveal, .reveal-item');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        // Prevent hero elements from animating underneath the preloader
        if (entry.target.closest('.hero') || entry.target.closest('.hook')) {
          const preloader = document.getElementById('preloader');
          if (preloader && preloader.style.display !== 'none') {
            document.addEventListener('preloaderComplete', () => {
              entry.target.classList.add('visible', 'revealed');
            }, { once: true });
          } else {
            entry.target.classList.add('visible', 'revealed');
          }
        } else {
          entry.target.classList.add('visible', 'revealed');
        }
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });

  revealElements.forEach((el, index) => {
    // Prevent double-animation on elements that use the word-by-word blur text reveal
    if (el.tagName === 'H1' || el.tagName === 'H2' || el.querySelector('.blur-word') || el.classList.contains('hero-title')) {
      el.classList.remove('reveal', 'fade-up');
      el.classList.add('visible', 'revealed'); // Force parent visible so children can animate independently
      return; 
    }
    
    el.dataset.index = index;
    observer.observe(el);
  });
}

// ---------------------------------------------------------
// 3.1 OPTIMIZED CUSTOM SCROLLBAR
function initOptimizedScrollbar() {
  const scrollbar = document.getElementById('customScrollbar');
  const thumb = document.getElementById('scrollbarThumb');
  if (!scrollbar || !thumb) return;

  let isDragging = false;
  let startY = 0;
  let startScrollTop = 0;
  let thumbHeight = 40;
  let trackHeight = 0;
  let contentHeight = 0;
  let viewHeight = 0;
  let scrollRatio = 0;

  function updateDimensions() {
    viewHeight = window.innerHeight;
    contentHeight = document.documentElement.scrollHeight;
    trackHeight = scrollbar.clientHeight; 
    
    // Calculate thumb height proportionally
    const visibleRatio = viewHeight / contentHeight;
    thumbHeight = Math.max(Math.round(visibleRatio * trackHeight), 40);
    thumb.style.height = `${thumbHeight}px`;
    
    // Update scroll ratio for movement mapping
    scrollRatio = (contentHeight - viewHeight) / (trackHeight - thumbHeight);
    
    updateThumbPosition();
  }

  function updateThumbPosition() {
    if (isDragging) return;
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const thumbY = scrollTop / scrollRatio;
    thumb.style.transform = `translate3d(0, ${thumbY}px, 0)`;
  }

  // Use ResizeObserver to handle dynamic content height changes — observe only the root for maximum efficiency
  const resizeObserver = new ResizeObserver(() => {
    requestAnimationFrame(updateDimensions);
  });
  resizeObserver.observe(document.documentElement);

  // Dragging logic
  thumb.addEventListener('mousedown', (e) => {
    isDragging = true;
    startY = e.clientY;
    startScrollTop = window.pageYOffset || document.documentElement.scrollTop;
    document.body.classList.add('cursor-active');
    document.body.style.userSelect = 'none';
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const deltaY = e.clientY - startY;
    const newScrollTop = startScrollTop + deltaY * scrollRatio;
    window.scrollTo(0, newScrollTop);
    
    // Force immediate thumb update during drag
    const thumbY = Math.min(Math.max(0, (window.pageYOffset || document.documentElement.scrollTop) / scrollRatio), trackHeight - thumbHeight);
    thumb.style.transform = `translate3d(0, ${thumbY}px, 0)`;
  });

  window.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      document.body.classList.remove('cursor-active');
      document.body.style.userSelect = '';
    }
  });

  // Track click to jump
  scrollbar.addEventListener('click', (e) => {
    if (e.target === thumb) return;
    const rect = scrollbar.getBoundingClientRect();
    const clickY = e.clientY - rect.top;
    const targetScrollTop = (clickY - thumbHeight / 2) * scrollRatio;
    window.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
  });

  // Hover effects for custom cursor
  scrollbar.addEventListener('mouseenter', () => {
    document.body.classList.add('cursor-hover');
  });
  scrollbar.addEventListener('mouseleave', () => {
    if (!isDragging) document.body.classList.remove('cursor-hover');
  });

  // Passive scroll listener for high performance
  window.addEventListener('scroll', () => {
    requestAnimationFrame(updateThumbPosition);
  }, { passive: true });

  // Initial call
  updateDimensions();
  window.addEventListener('resize', () => requestAnimationFrame(updateDimensions), { passive: true });
}

// ---------------------------------------------------------
// 4. MEGA MENUS & MOBILE NAV
function initMegaMenus() {
  const navItems = document.querySelectorAll('.has-mega');
  const megaMenus = document.querySelectorAll('.mega-menu');
  let megaTimeout;

  navItems.forEach(item => {
    item.addEventListener('mouseenter', () => {
       clearTimeout(megaTimeout);
       const megaId = item.getAttribute('data-mega');
       const mega = document.getElementById('mega' + megaId.charAt(0).toUpperCase() + megaId.slice(1));
       
       // Close others
       navItems.forEach(ni => {
           ni.classList.remove('active', 'open');
       });
       document.querySelectorAll('.mega-menu').forEach(m => m.classList.remove('open'));
       
       // Open current
       if (mega) {
           item.classList.add('active', 'open');
           mega.classList.add('open');
       }
    });
    
    item.addEventListener('mouseleave', () => {
       megaTimeout = setTimeout(() => {
           document.querySelectorAll('.mega-menu').forEach(m => m.classList.remove('open'));
           navItems.forEach(ni => ni.classList.remove('active', 'open'));
       }, 200); // Small delay to allow cursor to move into the mega menu
    });
  });
  
  megaMenus.forEach(mega => {
     mega.addEventListener('mouseenter', () => {
         clearTimeout(megaTimeout);
         mega.classList.add('open');
         const parentNav = document.querySelector(`[data-mega="${mega.getAttribute('data-mega-id')}"]`);
         if(parentNav) parentNav.classList.add('active', 'open');
     });
     mega.addEventListener('mouseleave', () => {
         megaTimeout = setTimeout(() => {
             mega.classList.remove('open');
             navItems.forEach(ni => ni.classList.remove('active', 'open'));
         }, 200);   
     });
  });

  document.querySelector('.site-header').addEventListener('mouseleave', () => {
      megaTimeout = setTimeout(() => {
          megaMenus.forEach(m => m.classList.remove('open'));
          navItems.forEach(ni => ni.classList.remove('active', 'open'));
      }, 200);
  });
}

// ---------------------------------------------------------
// 5. SMOOTH SCROLL & PERSISTENT PARTICLES
function initSmoothScroll() {
   document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
              const targetId = this.getAttribute('href');
              if (targetId === '#') return; // let a href="#" default action (like returning to top)
              
              const targetElement = document.querySelector(targetId);
              
              if (targetElement) {
                e.preventDefault();
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
              } else {
                // If it doesn't exist on this page, let normal navigation handle it (e.g. redirect to homepage)
                e.preventDefault();
                window.location.href = '/' + targetId;
              }          });
      });
  }
function initPersistentParticles() {
  const canvas = document.getElementById('bgParticles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  
  let particles = [];
  for(let i=0; i<35; i++) { // Reduced count slightly for performance
     particles.push({x: Math.random()*canvas.width, y: Math.random()*canvas.height, s: Math.random()*1.5 + 0.5, vx: (Math.random()-0.5)*0.4, vy: (Math.random()-0.5)*0.4});
  }
  
  let isVisible = true;
  const observer = new IntersectionObserver((entries) => {
    if (entries[0]) isVisible = entries[0].isIntersecting;
  });
  observer.observe(canvas);

  function draw() {
     if (isVisible) {
       ctx.clearRect(0,0,canvas.width, canvas.height);
       ctx.fillStyle = 'rgba(200, 241, 53, 0.4)';
       ctx.beginPath();
       particles.forEach(p => {
          ctx.moveTo(p.x, p.y);
          ctx.arc(p.x, p.y, p.s, 0, Math.PI*2);
          p.x += p.vx; p.y += p.vy;
          if(p.x < 0 || p.x > canvas.width) p.vx *= -1;
          if(p.y < 0 || p.y > canvas.height) p.vy *= -1;
       });
       ctx.fill();
     }
     requestAnimationFrame(draw);
  }
  draw();
  window.addEventListener('resize', () => {
     canvas.width = window.innerWidth;
     canvas.height = window.innerHeight;
  }, { passive: true });
}

// ---------------------------------------------------------
// 6. LIQUID BACKGROUND
function initLiquidBackground() {
  const containers = document.querySelectorAll('.liquid-canvas-container');
  if (containers.length === 0) return;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.PlaneGeometry(2, 2);

  const uniforms = {
    u_time: { value: 0.0 },
    u_resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    u_color1: { value: new THREE.Color(0x0d0d0d) }, // Background dark
    u_color2: { value: new THREE.Color(0x1a2400) }, // Dark green/olive
    u_color3: { value: new THREE.Color(0x769b0f) }, // Vibrant accent
    u_color4: { value: new THREE.Color(0xc8f135) }  // Core accent
  };

  // Upgraded shader optimized for framer-like liquid aesthetic
  const material = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float u_time;
      uniform vec2 u_resolution;
      uniform vec3 u_color1;
      uniform vec3 u_color2;
      uniform vec3 u_color3;
      uniform vec3 u_color4;
      varying vec2 vUv;

      // Smooth noise helpers
      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }
      float snoise(vec2 v) {
        const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        vec2 i  = floor(v + dot(v, C.yy));
        vec2 x0 = v - i + dot(i, C.xx);
        vec2 i1;
        i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = mod289(i);
        vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
        vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
        m = m*m;
        m = m*m;
        vec3 x = 2.0 * fract(p * C.www) - 1.0;
        vec3 h = abs(x) - 0.5;
        vec3 ox = floor(x + 0.5);
        vec3 a0 = x - ox;
        m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
        vec3 g;
        g.x  = a0.x  * x0.x  + h.x  * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
      }

      void main() {
        vec2 st = gl_FragCoord.xy / u_resolution.xy;
        st.x *= u_resolution.x / u_resolution.y;

        vec2 pos = vec2(st * 2.0); // Size factor
        pos.x += sin(u_time * 0.1) * 0.5;
        pos.y += cos(u_time * 0.1) * 0.5;
        
        float n = snoise(pos + u_time * 0.15); // Base flow
        n += 0.5 * snoise(pos * 2.0 - u_time * 0.2); // Mid ripples
        n += 0.25 * snoise(pos * 4.0 + u_time * 0.1); // Fine details
        n = n * 0.5 + 0.5; // Map to 0-1

        // Interpolate colors for liquid effect
        vec3 color = mix(u_color1, u_color2, smoothstep(0.1, 0.4, n));
        color = mix(color, u_color3, smoothstep(0.4, 0.7, n));
        color = mix(color, u_color4, smoothstep(0.7, 0.9, n));

        // Add subtle vignette
        float dist = distance(gl_FragCoord.xy / u_resolution.xy, vec2(0.5));
        color = mix(color, u_color1, smoothstep(0.5, 1.2, dist));

        gl_FragColor = vec4(color, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  // We assign a renderer instance per container for multi-canvas usage
  const renderers = [];

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const data = renderers.find(r => r.container === entry.target);
      if (data) data.isVisible = entry.isIntersecting;
    });
  }, { rootMargin: '100px' });

  const DPR_LIQ = Math.min(window.devicePixelRatio || 1, 1);
  containers.forEach(container => {
    const w = container.parentElement.clientWidth;
    const h = container.parentElement.clientHeight;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(DPR_LIQ);
    renderer.setSize(w, h);
    Object.assign(container.style, { position:'absolute', top:'0', left:'0', width:'100%', height:'100%', zIndex:'-1', overflow:'hidden' });
    container.appendChild(renderer.domElement);
    renderers.push({ renderer, container, isVisible: false });
    observer.observe(container);
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      renderer.setSize(width, height);
    });
    ro.observe(container.parentElement);
  });

  let rafId;
  function animate(time) {
    rafId = requestAnimationFrame(animate);
    uniforms.u_time.value = time * 0.0004;
    renderers.forEach(data => { if (data.isVisible) data.renderer.render(scene, camera); });
  }
  animate(0);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(rafId);
    else rafId = requestAnimationFrame(animate);
  });
}

// ---------------------------------------------------------
// 6.5 SPECTRA NOISE BACKGROUND (Homepage Hook)
function initSpectraNoise() {
  const containers = document.querySelectorAll('.spectra-canvas-container');
  if (containers.length === 0) return;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.PlaneGeometry(2, 2);

  const uniforms = {
    u_time: { value: 0.0 },
    u_resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    u_accent: { value: new THREE.Color(0xc8f135) },
    u_noise: { value: 0.15 },
    u_scan: { value: 0.1 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float u_time;
      uniform vec2 u_resolution;
      uniform vec3 u_accent;
      uniform float u_noise;
      uniform float u_scan;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p *= 2.0;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_resolution.xy;
        vec2 p = uv * 2.5;
        
        // Liquid Spectra Flow
        float t = u_time * 0.2;
        float n = fbm(p + fbm(p + t));
        
        // Coloration using project accent
        vec3 color = mix(vec3(0.05, 0.05, 0.05), u_accent * 0.4, n);
        color = mix(color, u_accent, pow(n, 4.0) * 0.6);
        
        // Add Grain
        float grain = hash(uv + t) * u_noise;
        color += grain;
        
        // Scanlines
        float scanline = sin(uv.y * u_resolution.y * 0.8) * u_scan;
        color -= scanline;
        
        // Vignette
        float vignette = 1.0 - length(uv - 0.5) * 1.5;
        color *= clamp(vignette, 0.0, 1.0);

        gl_FragColor = vec4(color, 1.0);
      }
    `,
    transparent: true
  });

  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  const renderers = [];
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const data = renderers.find(r => r.container === entry.target);
      if (data) data.isVisible = entry.isIntersecting;
    });
  }, { rootMargin: '100px' });

  const DPR_SPEC = Math.min(window.devicePixelRatio || 1, 1);
  containers.forEach(container => {
    const w = container.clientWidth || container.parentElement.clientWidth;
    const h = container.clientHeight || container.parentElement.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(DPR_SPEC);
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);
    renderers.push({ renderer, container, isVisible: false });
    observer.observe(container);
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      renderer.setSize(width, height);
      uniforms.u_resolution.value.set(width * DPR_SPEC, height * DPR_SPEC);
    });
    ro.observe(container);
  });

  let sRafId;
  function animate(time) {
    sRafId = requestAnimationFrame(animate);
    uniforms.u_time.value = time * 0.001;
    renderers.forEach(d => { if (d.isVisible) d.renderer.render(scene, camera); });
  }
  animate(0);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(sRafId);
    else sRafId = requestAnimationFrame(animate);
  });
}

// ---------------------------------------------------------
// 7. MOBILE NAV & ACCORDIONS
function initMobileNav() {
  const hamburger = document.getElementById('hamburger');
  const overlay = document.getElementById('mobileNavOverlay');
  const mainNav = document.getElementById('mainNav');
  
  if (hamburger && overlay) {
    hamburger.addEventListener('click', () => {
      // Toggle the overlay visibility
      overlay.classList.toggle('active');
      // Update hamburger animation state
      hamburger.classList.toggle('active');
      
      if (mainNav) {
         mainNav.classList.toggle('active');
      }
    });
  }

  // Handle accordion toggles in mobile nav
  const accordions = document.querySelectorAll('.accordion-trigger');
  accordions.forEach(acc => {
    acc.addEventListener('click', function() {
      const panel = this.nextElementSibling;
      this.classList.toggle('active');
      
      if (panel.style.maxHeight) {
        panel.style.maxHeight = null;
      } else {
        panel.style.maxHeight = panel.scrollHeight + "px";
      }
    });
  });
}

// ---------------------------------------------------------
// 8. HLS VIDEO BACKGROUNDS
function initVideos() {
  const videos = [
    { id: 'heroVideo' },
    { id: 'processVideo' },
    { id: 'ctaVideo' }
  ];

  videos.forEach(vData => {
    const videoNode = document.getElementById(vData.id);
    if (!videoNode) return;

    const hlsSource = videoNode.dataset.hlsSrc || videoNode.getAttribute('data-hls-src') || videoNode.getAttribute('src');
    if (!hlsSource || hlsSource.includes('fake-')) return;

    if (typeof Hls === 'undefined') {
      if (videoNode.canPlayType('application/vnd.apple.mpegurl')) {
        videoNode.src = hlsSource;
        videoNode.addEventListener('loadedmetadata', function() {
          videoNode.play().catch(() => {});
        });
      }
      return;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        startLevel: 2, // Force higher starting quality instead of lowest
        capLevelToPlayerSize: true // Optimize for screen size
      });
      hls.loadSource(hlsSource);
      hls.attachMedia(videoNode);
      hls.on(Hls.Events.MANIFEST_PARSED, function() {
        videoNode.play().catch(() => {});
      });
    } else if (videoNode.canPlayType('application/vnd.apple.mpegurl')) {
      videoNode.src = hlsSource;
      videoNode.addEventListener('loadedmetadata', function() {
        videoNode.play().catch(() => {});
      });
    }
  });
}

// ---------------------------------------------------------
// 9. LOGO EFFECTS
function initLogoEffects() {
  document.querySelectorAll('.logo').forEach(logo => {
    logo.addEventListener('mousedown', () => logo.classList.add('glow-click')); 
    logo.addEventListener('mouseup', () => logo.classList.remove('glow-click'));
    logo.addEventListener('mouseleave', () => logo.classList.remove('glow-click'));
  });
}

// ---------------------------------------------------------
// 10. ENHANCEMENT LAYER (Pixel + Storytelling Scroll)
function initEnhancements() {
  // 1. Enhanced Navbar Scroll — passive + rAF
  const header = document.querySelector('.site-header');
  if (header) {
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          header.classList.toggle('scrolled', window.scrollY > 80);
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }

  // 2. Blur-word reveal — ONE shared IntersectionObserver for all headings (not N observers)
  const headings = document.querySelectorAll('h1, h2');
  headings.forEach(heading => {
    if (heading.dataset.blurReady === 'true' || heading.querySelector('.word-wrap')) return;
    if (heading.children.length === 0 || (heading.children.length === 1 && heading.children[0].tagName === 'BR')) {
      const text = heading.textContent;
      heading.textContent = '';
      text.trim().split(/(\s+)/).forEach(word => {
        if (!word.trim()) { heading.appendChild(document.createTextNode(word)); return; }
        const wrap = document.createElement('span');
        wrap.className = 'word-wrap';
        wrap.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:top';
        const inner = document.createElement('span');
        inner.className = 'blur-word';
        inner.textContent = word;
        inner.style.cssText = 'display:inline-block;filter:blur(10px);opacity:0;transform:translateY(40px)';
        wrap.appendChild(inner);
        heading.appendChild(wrap);
      });
    }
  });

  const headingObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const target = entry.target;
      const reveal = () => {
        target.querySelectorAll('.blur-word').forEach((w, i) => {
          if (!w.classList.contains('revealed')) w.style.transitionDelay = `${i * 40}ms`;
          w.classList.add('revealed', 'visible');
        });
      };
      if (target.classList.contains('hero-title')) {
        const pre = document.getElementById('preloader');
        if (pre && pre.style.display !== 'none') document.addEventListener('preloaderComplete', reveal, { once: true });
        else reveal();
      } else {
        reveal();
      }
      headingObserver.unobserve(target);
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });
  headings.forEach(h => headingObserver.observe(h));

  // 3. Section Additions (Badge extraction)
  document.querySelectorAll('.hero-eyebrow, .section-label').forEach(label => {
    if(!label.classList.contains('badge-chip')) label.classList.add('badge-chip');
  });

  // 4. Section Enter Animation & Stats CountUp
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        // Animate cards
        const items = entry.target.querySelectorAll('.service-card, .stat-block, .pill');
        if (items.length) {
          gsap.fromTo(items, 
            { opacity: 0, scale: 0.97 },
            { opacity: 1, scale: 1, duration: 0.6, stagger: 0.06, ease: 'power2.out', clearProps: 'all' }
          );
        }

        // Stats CountUp
        const stats = entry.target.querySelectorAll('.stat-number');
        stats.forEach(stat => {
          if (stat.dataset.counted || !stat.textContent.match(/[0-9]/)) return;
          const text = stat.textContent;
          const matches = text.match(/([0-9.,]+)(.*)/);
          if (matches) {
            stat.dataset.counted = 'true';
            const finalVal = parseFloat(matches[1].replace(/,/g, ''));
            const suffix = matches[2] || '';
            
            gsap.fromTo(stat, { innerText: 0 }, {
              innerText: finalVal,
              duration: 1.5,
              ease: 'power2.out',
              onUpdate: function() {
                const num = Math.ceil(this.targets()[0].innerText);
                stat.textContent = num + suffix;
              }
            });
          }
        });
        sectionObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('section').forEach(sec => sectionObserver.observe(sec));

  // 5. Page Transitions
  document.body.style.opacity = '0';
  gsap.to(document.body, { opacity: 1, duration: 0.3, ease: 'power2.out', clearProps: 'all' });
  
  document.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', e => {
      const href = link.getAttribute('href');
      // Skip if anchor, outside URL, mailto, etc.
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || link.target === '_blank' || href.startsWith('tel:')) return;
      e.preventDefault();
      gsap.to(document.body, {
        opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: () => window.location.href = href
      });
    });
  });
}

// ---------------------------------------------------------
// 14. SHADER FLOW BACKGROUND (Raw WebGL for Performance)
class ShaderFlowBg {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.gl = this.canvas.getContext("webgl", { alpha: true, antialias: false });
    if (!this.gl) return;

    this.xScale = options.xScale || 1.1;
    this.yScale = options.yScale || 0.45;
    this.distortion = options.distortion || 0.04;
    this.speed = options.speed || 0.008;
    this.timeValue = 0;
    this.animationId = null;

    this.init();
  }

  init() {
    const vsSource = `
        attribute vec2 position;
        void main() {
            gl_Position = vec4(position, 0.0, 1.0);
        }
    `;
    const fsSource = `
        precision mediump float;
        uniform vec2 resolution;
        uniform float time;
        uniform float xScale;
        uniform float yScale;
        uniform float distortion;

        void main() {
            vec2 p = (gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y);
            float d = length(p) * distortion;
            
            // Chromatic distortion mapping
            float rx = p.x * (1.0 + d);
            float gx = p.x;
            float bx = p.x * (1.0 - d);
            
            // Wave flow logic from Framer reference
            float r = 0.05 / abs(p.y + sin((rx + time) * xScale) * yScale);
            float g = 0.05 / abs(p.y + sin((gx + time) * xScale) * yScale) * 0.9;
            float b = 0.05 / abs(p.y + sin((bx + time) * xScale) * yScale) * 0.8;
            
            gl_FragColor = vec4(r, g, b, 0.6); // Semi-transparent for overlay
        }
    `;

    this.program = this.createProgram(vsSource, fsSource);
    this.gl.useProgram(this.program);

    const positions = new Float32Array([-1,-1, 1,-1, -1,1, 1,-1, -1,1, 1,1]);
    const buffer = this.gl.createBuffer();
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, positions, this.gl.STATIC_DRAW);

    const posLoc = this.gl.getAttribLocation(this.program, "position");
    this.gl.enableVertexAttribArray(posLoc);
    this.gl.vertexAttribPointer(posLoc, 2, this.gl.FLOAT, false, 0, 0);

    this.uniforms = {
      resolution: this.gl.getUniformLocation(this.program, "resolution"),
      time: this.gl.getUniformLocation(this.program, "time"),
      xScale: this.gl.getUniformLocation(this.program, "xScale"),
      yScale: this.gl.getUniformLocation(this.program, "yScale"),
      distortion: this.gl.getUniformLocation(this.program, "distortion")
    };

    this.isVisible = false;
    this.observer = new IntersectionObserver((entries) => {
      if (entries[0]) {
        this.isVisible = entries[0].isIntersecting;
      }
    }, { rootMargin: '100px' });
    this.observer.observe(this.canvas);

    this.handleResize();
    window.addEventListener("resize", () => this.handleResize());
    this.animate();
  }

  createProgram(vs, fs) {
    const vShader = this.createShader(this.gl.VERTEX_SHADER, vs);
    const fShader = this.createShader(this.gl.FRAGMENT_SHADER, fs);
    const prog = this.gl.createProgram();
    this.gl.attachShader(prog, vShader);
    this.gl.attachShader(prog, fShader);
    this.gl.linkProgram(prog);
    return prog;
  }

  createShader(type, src) {
    const shader = this.gl.createShader(type);
    this.gl.shaderSource(shader, src);
    this.gl.compileShader(shader);
    return shader;
  }

  handleResize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1);
    const width  = this.canvas.parentElement.clientWidth;
    const height = this.canvas.parentElement.clientHeight;
    this.canvas.width  = Math.round(width  * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.gl.uniform2f(this.uniforms.resolution, this.canvas.width, this.canvas.height);
  }

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate());
    if (!this.isVisible) return;

    this.timeValue += this.speed;
    this.gl.uniform1f(this.uniforms.time, this.timeValue);
    this.gl.uniform1f(this.uniforms.xScale, this.xScale);
    this.gl.uniform1f(this.uniforms.yScale, this.yScale);
    this.gl.uniform1f(this.uniforms.distortion, this.distortion);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
  }
}

function initShaderFlow() {
  // Process Section Shader
  const processCanvas = document.getElementById('shader-flow-canvas');
  if (processCanvas) {
    new ShaderFlowBg(processCanvas, {
      xScale: 1.2,
      yScale: 0.45,
      distortion: 0.04,
      speed: 0.008
    });
  }
}

// ---------------------------------------------------------
// AURA NIGHT SKY BACKGROUND (Nova Section)
function initNovaLiquid() {
  const container = document.getElementById('nova-liquid-bg');
  if (!container) return;

  new AuraNightSky({
    container: container,
    backgroundColor: '#050505',
    stripesColor: '#0a0a0a',
    rainbowColors: [
      '#4a6b00',   // Deep olive
      '#c8f135',   // Lime accent (primary brand)
      '#1a2e00',   // Dark forest
      '#8ab820',   // Muted lime
      '#4a6b00'    // Deep olive (wrap)
    ],
    speed: 0.8,
    stripeWidth: 7,
    fadeEdges: true,
    fadeStrength: 55,
    opacity: 0.45,
    blur: 12,
    saturate: 250
  });
}

// ---------------------------------------------------------
// FRAMER EYES INTEGRATION
function initFramerEyes() {
  const eyeLetters = document.querySelectorAll('.letter-eye');
  if (eyeLetters.length === 0) return;

  const pupils = document.querySelectorAll('.letter-eye .pupil');

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let currentX = mouseX;
  let currentY = mouseY;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  }, { passive: true });

  let eyeRects = [];
  function cacheEyeRects() {
    eyeRects = Array.from(eyeLetters).map(letter => {
      const rect = letter.getBoundingClientRect();
      return {
        // Absolute document positions
        centerX: rect.left + rect.width / 2 + window.scrollX,
        centerY: rect.top + rect.height / 2 + window.scrollY
      };
    });
  }
  
  // Cache initially and on resize
  cacheEyeRects();
  window.addEventListener('resize', cacheEyeRects, { passive: true });

  function animate() {
    currentX += (mouseX - currentX) * 0.1;
    currentY += (mouseY - currentY) * 0.1;

    const scrollY = window.scrollY;
    const scrollX = window.scrollX;

    eyeRects.forEach((rectData, index) => {
      const pupil = pupils[index];
      if (!pupil) return;

      const viewportCenterX = rectData.centerX - scrollX;
      const viewportCenterY = rectData.centerY - scrollY;

      const angle = Math.atan2(currentY - viewportCenterY, currentX - viewportCenterX);
      const distance = Math.min(
        Math.hypot(currentX - viewportCenterX, currentY - viewportCenterY) / 50,
        5 
      );

      const moveX = Math.cos(angle) * distance;
      const moveY = Math.sin(angle) * distance;

      pupil.style.transform = `translate(calc(-50% + ${moveX}px), calc(-50% + ${moveY}px))`;
    });

    requestAnimationFrame(animate);
  }

  animate();
}

// ---------------------------------------------------------
// SMOOTH SCROLL (LENIS)
// Lenis Removed

// ---------------------------------------------------------
// CAMERA PARALLAX
// Camera Parallax Removed

// ---------------------------------------------------------
// LIFECYCLE
document.addEventListener('DOMContentLoaded', () => {
  initPreloader();
  initCursor();
  initScrollReveal();
  initMegaMenus();
  initSmoothScroll();
  // initPersistentParticles(); 
  // High-performance smooth scroll & parallax removed
  // initLiquidBackground();
  // initSpectraNoise();
  // initNovaLiquid();
  // initShaderFlow();
  
  initMobileNav();
  initOptimizedScrollbar();
  initEnhancements();

  // const lenis = initLenis();
  // initCameraParallax();
  
  // WebGL Backgrounds
  initNovaOrb();
  initServicesOrb();
  // AuraNightSky requires a container — disabled for global performance
  // const novaLiquidContainer = document.getElementById('nova-liquid-bg');
  // if (novaLiquidContainer) new AuraNightSky({ container: novaLiquidContainer, opacity: 0.35, blur: 10, speed: 0.6, saturate: 200 });
  
  // Let IntersectionObserver handle hero reveal after preloader finishes
  document.addEventListener('preloaderComplete', () => {
    // ScrollTrigger update needed after preloader releases scroll
    ScrollTrigger.refresh();
  }, { once: true });

  initVideos();
  initLogoEffects();
  initFramerEyes();
});

// ---------------------------------------------------------
// MAGNIFIER INTRO SEQUENCE (REACT)
/* 
import('./ReactMagnifier.jsx').then((m) => {
  m.mountMagnifier();
});
*/
