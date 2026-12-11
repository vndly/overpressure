<!-- A small round sonar scope sweeping for the crew while the lobby joins it: range rings on the phosphor screen, a beam
     turning with a fading trail, and an echo lighting as the beam passes; in a bakelite bezel rimmed in dark brass. A
     decoration only: the status line says what is happening -->
<template>
  <div class="crew-search-scope" aria-hidden="true">
    <svg class="crew-search-scope-rings" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="16" />
      <circle cx="50" cy="50" r="32" />
      <line x1="50" y1="2" x2="50" y2="98" />
      <line x1="2" y1="50" x2="98" y2="50" />
    </svg>
    <div class="crew-search-scope-sweep"></div>
    <div class="crew-search-scope-echo"></div>
  </div>
</template>

<style scoped>
/* The screen, round in its bezel and rim, its shade deepening towards the rim */
.crew-search-scope {
  position: relative;
  flex: none;
  width: 8.5rem;
  aspect-ratio: 1;
  border: 0.1875rem solid var(--color-bakelite);
  border-radius: 50%;
  outline: 0.125rem solid var(--color-brass-dark);
  background: var(--color-scope);
  box-shadow: inset 0 0 0.75rem var(--color-screen-inset);
  overflow: hidden;
}

.crew-search-scope-rings {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: var(--color-phosphor-trace);
  stroke-width: 0.8;
}

/* The beam, a lit line from the centre to the rim, with its trail fading behind it as it turns clockwise */
.crew-search-scope-sweep {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(from -70deg, transparent, var(--color-phosphor-sweep) 70deg, transparent 70deg);
  animation: crew-search-scope-turn 2s linear infinite;
}

.crew-search-scope-sweep::after {
  position: absolute;
  top: 0;
  left: calc(50% - 1px);
  width: 2px;
  height: 50%;
  background: var(--color-phosphor);
  box-shadow: 0 0 0.375rem var(--color-phosphor-glow);
  content: '';
}

@keyframes crew-search-scope-turn {
  to {
    transform: rotate(1turn);
  }
}

/* An echo below right of the centre, lit as the beam crosses it a little past a third of the way round (about 129°),
   fading until the beam comes again */
.crew-search-scope-echo {
  position: absolute;
  top: 66%;
  left: 70%;
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 50%;
  background: var(--color-phosphor);
  box-shadow: 0 0 0.5rem var(--color-phosphor-glow);
  opacity: 0;
  animation: crew-search-scope-echo 2s linear infinite;
}

@keyframes crew-search-scope-echo {
  0%,
  34% {
    opacity: 0;
  }

  35% {
    opacity: 1;
  }

  100% {
    opacity: 0;
  }
}
</style>
