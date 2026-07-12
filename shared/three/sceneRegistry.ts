import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { SceneProps } from '@archwalk/react/three';

/**
 * Hand-placed 3D models, one file per system in content/scenes/, named after
 * the system id (content/scenes/url-shortener.tsx renders the "url-shortener"
 * diagram). Each loads lazily, so three.js never reaches an initial bundle.
 */
const loaders = import.meta.glob<{ default: ComponentType<SceneProps> }>('@content/scenes/*.tsx');

export const SCENES: Record<string, LazyExoticComponent<ComponentType<SceneProps>>> = Object.fromEntries(
  Object.entries(loaders).map(([file, load]) => [file.slice(file.lastIndexOf('/') + 1).replace(/\.tsx$/, ''), lazy(load)]),
);

export const hasScene = (id: string): boolean => id in SCENES;

/** The hand-made scene for a system, or undefined (Model3D then builds one from the spec). */
export const sceneFor = (id: string) => SCENES[id];
