import { ValleyExperience } from './ValleyExperience';

declare global {
  interface Window {
    __CreateGladeyeExperience?: (
      container: HTMLElement,
      onLoaded?: () => void,
      onIntroDone?: () => void
    ) => ValleyExperience;
  }
}

window.__CreateGladeyeExperience = (
  container: HTMLElement,
  onLoaded?: () => void,
  onIntroDone?: () => void
) => {
  return new ValleyExperience(container, { onLoaded, onIntroDone });
};
