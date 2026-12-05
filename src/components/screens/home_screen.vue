<!-- The first screen: the app's name, centred, until the game has something to show -->
<template>
  <main class="home-screen">
    <h1 class="home-title">Overpressure</h1>
  </main>
</template>

<style scoped>
.home-screen {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 1rem;
}

/* Sized to the viewport so the name stays on one line down to a 320px phone */
.home-title {
  font-size: clamp(2rem, 11vw, 5.5rem);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  text-align: center;
}
</style>
