const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.setAttribute('data-reveal', 'visible');
      reveal.unobserve(target);
    }
  });

  for (const block of document.querySelectorAll('[data-reveal]')) {
    if (block.getBoundingClientRect().top >= window.innerHeight) {
      block.setAttribute('data-reveal', 'pending');
      reveal.observe(block);
    }
  }
}

const footer = document.querySelector('[data-footer]');
if (footer && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    footer.toggleAttribute('data-in-view', entry.isIntersecting);
  }).observe(footer);
}
