export const navigationGuideMotionCss = `
@media (prefers-reduced-motion: reduce) {
  .board-nav-menu { opacity: 1; }
  .board-nav-ink { opacity: 1; }
}
@media (prefers-reduced-motion: no-preference) {
  .board-nav-card:hover .board-nav-wheel-mark,
  .board-nav-card:focus-within .board-nav-wheel-mark {
    animation: board-nav-wheel 1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-drag,
  .board-nav-card:focus-within .board-nav-drag,
  .board-nav-card:hover .board-nav-fingers,
  .board-nav-card:focus-within .board-nav-fingers {
    animation: board-nav-slide 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-pinch-left,
  .board-nav-card:focus-within .board-nav-pinch-left {
    animation: board-nav-pinch-left 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-pinch-right,
  .board-nav-card:focus-within .board-nav-pinch-right {
    animation: board-nav-pinch-right 1.1s ease-in-out infinite;
  }
  .board-nav-wheel-mark,
  .board-nav-drag,
  .board-nav-fingers,
  .board-nav-pinch-left,
  .board-nav-pinch-right,
  .board-nav-finger,
  .board-nav-stylus,
  .board-nav-stage {
    transform-box: fill-box;
    transform-origin: center;
  }
  .board-nav-menu {
    opacity: 0;
  }
  .board-nav-card:hover .board-nav-finger,
  .board-nav-card:focus-within .board-nav-finger,
  .board-nav-card:hover .board-nav-stylus,
  .board-nav-card:focus-within .board-nav-stylus {
    animation: board-nav-slide 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-ink,
  .board-nav-card:focus-within .board-nav-ink {
    stroke-dasharray: 1;
    animation: board-nav-ink 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-menu,
  .board-nav-card:focus-within .board-nav-menu {
    animation: board-nav-menu 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-stage-zoom,
  .board-nav-card:focus-within .board-nav-stage-zoom {
    animation: board-nav-zoom 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-stage-pan-y,
  .board-nav-card:focus-within .board-nav-stage-pan-y,
  .board-nav-card:hover .board-nav-stage-touch-pan,
  .board-nav-card:focus-within .board-nav-stage-touch-pan,
  .board-nav-card:hover .board-nav-stage-pan,
  .board-nav-card:focus-within .board-nav-stage-pan {
    animation: board-nav-stage-y 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-stage-pan-x,
  .board-nav-card:focus-within .board-nav-stage-pan-x {
    animation: board-nav-stage-x 1.1s ease-in-out infinite;
  }
  .board-nav-card:hover .board-nav-stage-pan-free,
  .board-nav-card:focus-within .board-nav-stage-pan-free {
    animation: board-nav-stage-free 1.1s ease-in-out infinite;
  }
}
@keyframes board-nav-wheel {
  0%, 100% { transform: translateY(-1px); }
  50% { transform: translateY(2px); }
}
@keyframes board-nav-slide {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(3px, -2px); }
}
@keyframes board-nav-pinch-left {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(3px, -2px); }
}
@keyframes board-nav-pinch-right {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(-3px, 2px); }
}
@keyframes board-nav-zoom {
  0%, 100% { transform: scale(0.8); }
  50% { transform: scale(1.25); }
}
@keyframes board-nav-stage-y {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}
@keyframes board-nav-stage-x {
  0%, 100% { transform: translateX(0); }
  50% { transform: translateX(4px); }
}
@keyframes board-nav-stage-free {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(3px, -3px); }
}
@keyframes board-nav-ink {
  0% { stroke-dashoffset: 1; opacity: 0.2; }
  55%, 100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes board-nav-menu {
  0%, 25% { opacity: 0; }
  40%, 100% { opacity: 1; }
}
`;
