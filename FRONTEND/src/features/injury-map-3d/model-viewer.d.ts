import type React from 'react';

type ModelViewerAttributes = React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
  src?: string;
  alt?: string;
  'camera-controls'?: boolean;
  'disable-zoom'?: boolean;
  'auto-rotate'?: boolean;
  'animation-name'?: string;
  'camera-orbit'?: string;
  'shadow-intensity'?: string;
  exposure?: string;
  'interaction-prompt'?: string;
  loading?: string;
};

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerAttributes;
    }
  }
}
