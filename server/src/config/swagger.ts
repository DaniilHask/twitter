export const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Twitter Clone API',
    version: '1.0.0',
    description: 'REST API финального проекта курса Node.js',
  },
  servers: [{ url: process.env.API_URL || 'http://localhost:3000' }],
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
  paths: {
    '/api/health': {
      get: { summary: 'Checking server status', responses: { '200': { description: 'OK' } } },
    },
    '/api/auth/register': {
      post: {
        summary: 'Registering a new user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'username', 'displayName', 'password'],
                properties: {
                  email: { type: 'string', example: 'user@example.com' },
                  username: { type: 'string', example: 'john_doe' },
                  displayName: { type: 'string', example: 'John Doe' },
                  password: { type: 'string', example: 'secret123' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'User created' } },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Logging in to the system (JWT)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['login', 'password'],
                properties: {
                  login: { type: 'string', example: 'demo@example.com' },
                  password: { type: 'string', example: 'demo12345' },
                  rememberMe: { type: 'boolean', example: true },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Successful login' } },
      },
    },
    '/api/auth/me': {
      get: { summary: 'Current authenticated user', responses: { '200': { description: 'Profile' } } },
    },
    '/api/posts/feed': {
      get: {
        summary: 'Personal feed of subscriptions (with pagination)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { '200': { description: 'List of posts' } },
      },
    },
    '/api/posts': {
      get: {
        summary: 'Search posts by text',
        parameters: [{ name: 'search', in: 'query', schema: { type: 'string' } }],
        responses: { '200': { description: 'Search results' } },
      },
      post: {
        summary: 'Create a post (up to 280 characters)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: {
                  content: { type: 'string', maxLength: 280, example: 'Hello World!' },
                  imageUrl: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Post created' } },
      },
    },
    '/api/posts/{id}/like': {
      post: {
        summary: 'Like a post',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' } },
      },
      delete: {
        summary: 'Unlike a post',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/users/{username}': {
      get: {
        summary: 'Profile of a user by username',
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Profile data' } },
      },
    },
    '/api/messages': {
      get: { summary: 'List of private conversations', responses: { '200': { description: 'Conversations' } } },
    },
  },
};