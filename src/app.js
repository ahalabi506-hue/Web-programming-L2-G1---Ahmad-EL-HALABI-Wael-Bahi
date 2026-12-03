import express from 'express';
import { fileURLToPath } from 'node:url';
import { stories } from './stories.js';
import { scenes, choices } from './scenes.js';
import { plays } from './plays.js';
import { errorHandler } from './http.js';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '160kb' }));
app.use('/api/stories', stories);
app.use('/api/scenes', scenes);
app.use('/api/choices', choices);
app.use('/api/plays', plays);
app.use(express.static(fileURLToPath(new URL('../public/', import.meta.url))));
app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
app.use(errorHandler);
