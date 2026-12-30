import { createApp } from 'vue';
import PromApp from './PromApp.vue';
import { captureUtm } from '../composables/useLead.js';
import { reveal } from '../utils/reveal.js';
import { startThemeClock } from '../composables/useTheme.js';
import '../styles.css';

captureUtm();
startThemeClock();
createApp(PromApp).directive('reveal', reveal).mount('#app');
