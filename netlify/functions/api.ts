import express from 'express';
import serverless from 'serverless-http';
import { apiRouter } from '../../src/routes/api.ts';

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '6mb' }));

// Support direct function invocation as well as /api/* redirect rewrites
app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);
app.use('/', apiRouter);

const serverlessHandler = serverless(app);

export const handler = async (event: unknown, context: unknown) => {
  return serverlessHandler(event as Parameters<typeof serverlessHandler>[0], context as Parameters<typeof serverlessHandler>[1]);
};
