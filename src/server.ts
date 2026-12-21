import fs from 'fs';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors'; // Import the cors package
import BaseRouter from './modules/main.routes';
// import logger from './insfrastructure/logger/logger';
import { dbConn } from './insfrastructure/db/dbConn';
import "src/shared/events/event.listeners";
import { errorHandlerMiddleware } from './shared/middleware/error-handler.middleware';

dbConn();

const app = express();

// const corsOptions = {
//     origin: 'http://localhost:8000', // Replace with your frontend's URL
//     credentials: true, // Allow cookies to be sent with requests
// };

app.use(express.json());
app.use(cors()); // Add this line below the app.use(express.json()) line
app.use(cookieParser());

app.use('', BaseRouter);

// Serve the built frontend from the same address as the API, so the session cookie just works
const webRoot = path.resolve(process.cwd(), 'web/dist');
if (fs.existsSync(webRoot)) {
    app.use(express.static(webRoot));
    app.get('*', (req, res, next) => {
        if (!req.headers.accept?.includes('text/html')) return next();
        res.sendFile(path.join(webRoot, 'index.html'));
    });
}

app.use(errorHandlerMiddleware)

app.listen(Number(process.env.PORT) || 8000, process.env.HOST, () => {
    console.log(`Server running on http://${process.env.HOST}:${process.env.PORT}`);
});