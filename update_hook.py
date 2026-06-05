import re

with open("index.html", "r", encoding="utf-8") as f:
    html = f.read()

# Pattern to replace the hook section
hook_pattern = re.compile(r'(<section class="hook" id="hook">)(.*?)(</section>)', re.DOTALL)

new_hook_content = """<section class="hook" id="hook" style="position: relative; overflow: hidden; display: flex; align-items: center; min-height: 80vh;">
    <!-- Brain Spline Background/Side -->
    <div id="brain-spline-wrapper" style="position: absolute; right: 0; top: 0; bottom: 0; width: 60%; z-index: 0; overflow: hidden; pointer-events: none; opacity: 0.8; mix-blend-mode: screen;">
      <spline-viewer url="https://prod.spline.design/UgEc4VmtEsiDnEzS/scene.splinecode" events-target="global" unload-after="never"></spline-viewer>
    </div>

    <!-- Gradient to ensure text readability -->
    <div class="css-bg-gradient hook-gradient" aria-hidden="true" style="z-index: 1;"></div>
    
    <div class="container" style="position: relative; z-index: 2; width: 100%;">
      <div class="hook-block reveal" style="max-width: 60%;">
        <div class="hook-accent-line"></div>
        <blockquote class="hook-quote">
          Great brands aren't built on guesswork.<br>
          <em>They are engineered through consumer psychology.</em>
        </blockquote>
        <p class="hook-body">
          True market dominance requires more than just aesthetics. We reverse-engineer your audience's decision-making process, combining <strong>cognitive insights</strong> with data-driven architecture.<br><br>
          At Brand Operators, we build <span class="highlight">intelligent growth systems</span> that systematically turn attention into measurable revenue.
        </p>
      </div>
    </div>
  </section>"""

html = hook_pattern.sub(new_hook_content, html)

with open("index.html", "w", encoding="utf-8") as f:
    f.write(html)

print("Updated hook section.")
