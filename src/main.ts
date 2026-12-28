import './v2/styles/v2.css';
import { V2GameController } from './v2/app/v2GameController';

const canvas = document.getElementById('world-canvas') as HTMLCanvasElement | null;
const uiLayer = document.getElementById('ui-layer') as HTMLElement | null;

if (canvas && uiLayer) {
  new V2GameController(canvas, uiLayer);
}
