import './v3/styles/v3.css';
import { V3SliceController } from './v3/app/v3SliceController';

const canvas = document.getElementById('world-canvas') as HTMLCanvasElement | null;
const uiLayer = document.getElementById('ui-layer') as HTMLElement | null;

if (canvas && uiLayer) {
  new V3SliceController(canvas, uiLayer);
}
