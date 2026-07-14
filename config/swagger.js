const swaggerJSDoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Nexus Platform API',
      version: '1.0.0',
      description:
        'API documentation for Nexus — Investor & Entrepreneur Collaboration Platform. ' +
        'Covers Authentication, Meetings, Video Calling (signaling), Documents & E-Signature, and Payments.',
    },
    servers: [
      { url: 'http://localhost:5000', description: 'Local development' },
      { url: 'https://your-backend.onrender.com', description: 'Production (update after deploy)' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./routes/*.js'],
};

module.exports = swaggerJSDoc(options);