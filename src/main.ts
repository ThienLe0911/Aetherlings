import './v4/styles/v4.css';
import { V4ExplorationController } from './v4/app/v4ExplorationController';

const canvas = document.getElementById('world-canvas') as HTMLCanvasElement | null;
const uiLayer = document.getElementById('ui-layer') as HTMLElement | null;

if (canvas && uiLayer) {
  new V4ExplorationController(canvas, uiLayer);
}
