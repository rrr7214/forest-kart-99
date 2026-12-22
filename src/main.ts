import './style.css';
import { GameEngine } from './game/engine';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Could not find #game-canvas element');
}

const engine = new GameEngine(canvas);
engine.start();
