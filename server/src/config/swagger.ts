export const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'KoVa API',
    version: '2.0.0',
    description:
      'REST API documentation for the KoVa backend (authentication, posts, comments, groups, direct messages, notifications, users, and media uploads).',
  },
  servers: [
    {
      url: process.env.API_URL || 'http://localhost:3000',
      description: 'API server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Service health checks' },
    { name: 'Auth', description: 'Authentication, email verification, and password recovery' },
    { name: 'Posts', description: 'Feed, search, hashtags, engagement, and post CRUD' },
    { name: 'Comments', description: 'Post comments and comment likes' },
    { name: 'Groups', description: 'Community groups and memberships' },
    { name: 'Messages', description: 'Direct conversations and messages' },
    { name: 'Notifications', description: 'In-app and real-time notifications' },
    { name: 'Users', description: 'User profiles, search, and follow graph' },
    { name: 'Upload', description: 'Multipart media uploads' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    parameters: {
      PageParam: {
        name: 'page',
        in: 'query',
        schema: { type: 'integer', minimum: 1, default: 1 },
        description: '1-based page number',
      },
      LimitParam: {
        name: 'limit',
        in: 'query',
        schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 },
        description: 'Page size',
      },
      PostIdParam: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'string', format: 'uuid' },
        description: 'Post UUID',
      },
      CommentIdParam: {
        name: 'commentId',
        in: 'path',
        required: true,
        schema: { type: 'string', format: 'uuid' },
        description: 'Comment UUID',
      },
      GroupIdParam: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'string', format: 'uuid' },
        description: 'Group UUID',
      },
      UserIdParam: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'string', format: 'uuid' },
        description: 'User UUID',
      },
    },
    schemas: {
      PaginationMeta: {
        type: 'object',
        required: ['page', 'limit', 'total', 'totalPages'],
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 42 },
          totalPages: { type: 'integer', example: 5 },
        },
      },
      AuthorSummary: {
        type: 'object',
        required: ['id', 'username', 'displayName'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          username: { type: 'string', example: 'alex' },
          displayName: { type: 'string', example: 'Alex' },
          avatarUrl: { type: 'string', nullable: true, example: 'http://localhost:3000/uploads/avatar.png' },
        },
      },
      GroupSummary: {
        type: 'object',
        nullable: true,
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'TypeScript Builders' },
          slug: { type: 'string', example: 'ts-builders' },
          avatarUrl: { type: 'string', nullable: true },
          ownerId: { type: 'string', format: 'uuid' },
        },
      },
      Post: {
        type: 'object',
        required: ['id', 'content', 'createdAt', 'author'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          content: { type: 'string', maxLength: 280, example: 'Shipping #ts tests' },
          imageUrl: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          postedAsGroup: { type: 'boolean', example: false },
          groupId: { type: 'string', format: 'uuid', nullable: true },
          group: { $ref: '#/components/schemas/GroupSummary' },
          author: { $ref: '#/components/schemas/AuthorSummary' },
          likesCount: { type: 'integer', example: 12 },
          isLiked: { type: 'boolean', example: false },
          repostsCount: { type: 'integer', example: 3 },
          isReposted: { type: 'boolean', example: false },
          commentsCount: { type: 'integer', example: 5 },
          viewsCount: { type: 'integer', example: 180 },
          hasViewed: { type: 'boolean', example: true },
          repostedBy: { $ref: '#/components/schemas/AuthorSummary' },
        },
      },
      PaginatedPosts: {
        type: 'object',
        required: ['items', 'meta'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/Post' } },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      CreatePostInput: {
        type: 'object',
        required: ['content'],
        properties: {
          content: { type: 'string', minLength: 1, maxLength: 280, example: 'Hello World! #ts' },
          imageUrl: { type: 'string', nullable: true, example: 'http://localhost:3000/uploads/post.png' },
        },
      },
      Comment: {
        type: 'object',
        required: ['id', 'postId', 'authorId', 'content', 'createdAt'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          postId: { type: 'string', format: 'uuid' },
          authorId: { type: 'string', format: 'uuid' },
          content: { type: 'string', example: 'Great write-up!' },
          likesCount: { type: 'integer', example: 2 },
          isLiked: { type: 'boolean', example: false },
          createdAt: { type: 'string', format: 'date-time' },
          author: { $ref: '#/components/schemas/AuthorSummary' },
        },
      },
      Group: {
        type: 'object',
        required: ['id', 'name', 'slug', 'ownerId'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Backend Engineers' },
          slug: { type: 'string', example: 'backend-engineers' },
          description: { type: 'string', nullable: true },
          avatarUrl: { type: 'string', nullable: true },
          ownerId: { type: 'string', format: 'uuid' },
          isMember: { type: 'boolean', example: true },
          membersCount: { type: 'integer', example: 24 },
        },
      },
      Message: {
        type: 'object',
        required: ['id', 'senderId', 'recipientId', 'content', 'createdAt'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          senderId: { type: 'string', format: 'uuid' },
          recipientId: { type: 'string', format: 'uuid' },
          content: { type: 'string', example: 'Hey, are you joining the call?' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Notification: {
        type: 'object',
        required: ['id', 'recipientId', 'type', 'message', 'read', 'createdAt'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          recipientId: { type: 'string', format: 'uuid' },
          actorId: { type: 'string', format: 'uuid', nullable: true },
          type: { type: 'string', example: 'NEW_POST' },
          message: { type: 'string', example: 'Alex (@alex) published a new entry' },
          link: { type: 'string', nullable: true, example: '/' },
          read: { type: 'boolean', example: false },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      UserProfile: {
        type: 'object',
        required: ['id', 'username', 'displayName'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          email: { type: 'string', format: 'email' },
          username: { type: 'string', example: 'john_doe' },
          displayName: { type: 'string', example: 'John Doe' },
          bio: { type: 'string', nullable: true },
          avatarUrl: { type: 'string', nullable: true },
          followersCount: { type: 'integer', example: 15 },
          followingCount: { type: 'integer', example: 9 },
          isFollowing: { type: 'boolean', example: false },
        },
      },
      ErrorResponse: {
        type: 'object',
        required: ['message'],
        properties: {
          message: { type: 'string', example: 'Validation failed' },
          errors: { type: 'array', items: { type: 'object' } },
        },
      },
    },
    responses: {
      BadRequest: {
        description: 'Invalid request payload or query parameters',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      Unauthorized: {
        description: 'Missing or invalid JWT bearer token',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      Forbidden: {
        description: 'Insufficient permissions for the requested resource',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
      NotFound: {
        description: 'Requested resource was not found',
        content: {
          'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Check server status',
        security: [],
        responses: {
          '200': { description: 'Service is healthy' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'username', 'displayName', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'user@example.com' },
                  username: { type: 'string', example: 'john_doe' },
                  displayName: { type: 'string', example: 'John Doe' },
                  password: { type: 'string', minLength: 6, example: 'secret123' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'User created and verification email dispatched' },
          '400': { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in with credentials (JWT)',
        security: [],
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
                  rememberMe: { type: 'boolean', default: false },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Authenticated successfully; returns access token and user' },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current authenticated user',
        responses: {
          '200': {
            description: 'Current user profile',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/UserProfile' } },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Log out current session',
        security: [],
        responses: {
          '200': { description: 'Logged out' },
        },
      },
    },
    '/api/auth/verify-email': {
      post: {
        tags: ['Auth'],
        summary: 'Verify email address via token',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token'],
                properties: {
                  token: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Email verified' },
          '400': { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Request a password reset link',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'user@example.com' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Reset instructions sent if account exists' },
          '400': { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Reset account password using token',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token', 'password'],
                properties: {
                  token: { type: 'string' },
                  password: { type: 'string', minLength: 6 },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Password updated' },
          '400': { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/auth/google': {
      get: {
        tags: ['Auth'],
        summary: 'Start Google OAuth flow',
        security: [],
        responses: {
          '302': { description: 'Redirect to Google OAuth consent screen' },
        },
      },
    },
    '/api/auth/google/callback': {
      get: {
        tags: ['Auth'],
        summary: 'Google OAuth callback',
        security: [],
        responses: {
          '302': { description: 'Redirect to client with JWT in URL fragment' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts': {
      get: {
        tags: ['Posts'],
        summary: 'Search posts (supports #hashtag queries)',
        parameters: [
          { $ref: '#/components/parameters/PageParam' },
          { $ref: '#/components/parameters/LimitParam' },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Search text or #tag' },
        ],
        responses: {
          '200': {
            description: 'Paginated search results',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PaginatedPosts' } },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Posts'],
        summary: 'Create a post (up to 280 characters)',
        description:
          'Creates a post, emits Socket.IO post:new events to followers, and sends notifications to followers and mentioned users.',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreatePostInput' } },
          },
        },
        responses: {
          '201': {
            description: 'Post created',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/Post' } },
            },
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/feed': {
      get: {
        tags: ['Posts'],
        summary: 'Get following feed with reposts and pagination',
        parameters: [
          { $ref: '#/components/parameters/PageParam' },
          { $ref: '#/components/parameters/LimitParam' },
        ],
        responses: {
          '200': {
            description: 'Paginated feed',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PaginatedPosts' } },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/liked': {
      get: {
        tags: ['Posts'],
        summary: 'Get posts liked by the current user',
        parameters: [
          { $ref: '#/components/parameters/PageParam' },
          { $ref: '#/components/parameters/LimitParam' },
        ],
        responses: {
          '200': {
            description: 'Paginated liked posts',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PaginatedPosts' } },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/hashtags/trending': {
      get: {
        tags: ['Posts'],
        summary: 'Get trending hashtags',
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 30, default: 10 } },
        ],
        responses: {
          '200': {
            description: 'Trending tag counts',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: {
                    type: 'object',
                    required: ['tag', 'count'],
                    properties: {
                      tag: { type: 'string', example: 'typescript' },
                      count: { type: 'integer', example: 8 },
                    },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/hashtag/{tag}': {
      get: {
        tags: ['Posts'],
        summary: 'Get posts by hashtag',
        parameters: [
          { name: 'tag', in: 'path', required: true, schema: { type: 'string' }, description: 'Hashtag with or without leading #' },
          { $ref: '#/components/parameters/PageParam' },
          { $ref: '#/components/parameters/LimitParam' },
        ],
        responses: {
          '200': {
            description: 'Posts matching the hashtag',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PaginatedPosts' } },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/{id}': {
      delete: {
        tags: ['Posts'],
        summary: 'Delete a post owned by the current user',
        parameters: [{ $ref: '#/components/parameters/PostIdParam' }],
        responses: {
          '204': { description: 'Post deleted' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/posts/{id}/like': {
      post: {
        tags: ['Posts'],
        summary: 'Like a post',
        parameters: [{ $ref: '#/components/parameters/PostIdParam' }],
        responses: {
          '200': {
            description: 'Like state',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { liked: { type: 'boolean', example: true } },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Posts'],
        summary: 'Remove like from a post',
        parameters: [{ $ref: '#/components/parameters/PostIdParam' }],
        responses: {
          '200': {
            description: 'Updated like state',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { liked: { type: 'boolean', example: false } },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/{id}/repost': {
      post: {
        tags: ['Posts'],
        summary: 'Repost a post',
        parameters: [{ $ref: '#/components/parameters/PostIdParam' }],
        responses: {
          '200': {
            description: 'Repost state and count',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    reposted: { type: 'boolean', example: true },
                    repostsCount: { type: 'integer', example: 4 },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Posts'],
        summary: 'Undo a repost',
        parameters: [{ $ref: '#/components/parameters/PostIdParam' }],
        responses: {
          '200': {
            description: 'Updated repost state and count',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    reposted: { type: 'boolean', example: false },
                    repostsCount: { type: 'integer', example: 3 },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/{id}/view': {
      post: {
        tags: ['Posts'],
        summary: 'Record a post view for the current user',
        parameters: [{ $ref: '#/components/parameters/PostIdParam' }],
        responses: {
          '200': {
            description: 'Updated view stats',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    viewsCount: { type: 'integer', example: 120 },
                    hasViewed: { type: 'boolean', example: true },
                  },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/posts/{id}/comments': {
      get: {
        tags: ['Comments'],
        summary: 'List comments on a post',
        parameters: [
          { $ref: '#/components/parameters/PostIdParam' },
          { $ref: '#/components/parameters/PageParam' },
          { $ref: '#/components/parameters/LimitParam' },
        ],
        responses: {
          '200': {
            description: 'Comments list',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Comment' } },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Comments'],
        summary: 'Create a comment on a post',
        parameters: [{ $ref: '#/components/parameters/PostIdParam' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: {
                  content: { type: 'string', minLength: 1, example: 'Nice post!' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Comment created',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/Comment' } },
            },
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/posts/{id}/comments/{commentId}': {
      delete: {
        tags: ['Comments'],
        summary: 'Delete a comment',
        parameters: [
          { $ref: '#/components/parameters/PostIdParam' },
          { $ref: '#/components/parameters/CommentIdParam' },
        ],
        responses: {
          '204': { description: 'Comment deleted' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/posts/{id}/comments/{commentId}/like': {
      post: {
        tags: ['Comments'],
        summary: 'Like a comment',
        parameters: [
          { $ref: '#/components/parameters/PostIdParam' },
          { $ref: '#/components/parameters/CommentIdParam' },
        ],
        responses: {
          '200': { description: 'Comment liked' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Comments'],
        summary: 'Unlike a comment',
        parameters: [
          { $ref: '#/components/parameters/PostIdParam' },
          { $ref: '#/components/parameters/CommentIdParam' },
        ],
        responses: {
          '200': { description: 'Comment unliked' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/groups': {
      get: {
        tags: ['Groups'],
        summary: 'List groups',
        responses: {
          '200': {
            description: 'Groups list',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Group' } },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Groups'],
        summary: 'Create a group',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'Rust & Systems' },
                  description: { type: 'string', nullable: true },
                  avatarUrl: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Group created' },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/groups/{id}': {
      get: {
        tags: ['Groups'],
        summary: 'Get group details',
        parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
        responses: {
          '200': { description: 'Group details' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
      patch: {
        tags: ['Groups'],
        summary: 'Update group details',
        parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Rust & Systems' },
                  description: { type: 'string', nullable: true },
                  avatarUrl: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Group updated' },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/groups/{id}/join': {
      post: {
        tags: ['Groups'],
        summary: 'Join a group',
        parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
        responses: {
          '200': { description: 'Joined group' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/groups/{id}/leave': {
      delete: {
        tags: ['Groups'],
        summary: 'Leave a group',
        parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
        responses: {
          '200': { description: 'Left group' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/groups/{id}/posts': {
      post: {
        tags: ['Groups'],
        summary: 'Publish a post inside a group',
        parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CreatePostInput' } },
          },
        },
        responses: {
          '201': { description: 'Group post created' },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/messages': {
      get: {
        tags: ['Messages'],
        summary: 'List private conversations',
        responses: {
          '200': { description: 'Conversations list' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/messages/{userId}': {
      get: {
        tags: ['Messages'],
        summary: 'Get message history with a user',
        parameters: [
          { name: 'userId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          '200': {
            description: 'Messages in conversation',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Message' } },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Messages'],
        summary: 'Send a direct message to a user',
        parameters: [
          { name: 'userId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: {
                  content: { type: 'string', minLength: 1, example: 'Hello!' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Message sent',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/Message' } },
            },
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List notifications for the current user',
        responses: {
          '200': {
            description: 'Notifications list',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Notification' } },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark all notifications as read',
        responses: {
          '200': { description: 'All notifications marked as read' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark a notification as read',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          '200': { description: 'Notification marked as read' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'Search users',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { $ref: '#/components/parameters/PageParam' },
          { $ref: '#/components/parameters/LimitParam' },
        ],
        responses: {
          '200': { description: 'Matching users' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/users/me': {
      patch: {
        tags: ['Users'],
        summary: 'Update current user profile',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  displayName: { type: 'string', example: 'Dan' },
                  bio: { type: 'string', nullable: true },
                  avatarUrl: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Updated user profile' },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/users/{username}': {
      get: {
        tags: ['Users'],
        summary: 'Get user profile by username',
        parameters: [
          { name: 'username', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Profile data',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/UserProfile' } },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/users/{id}/follow': {
      post: {
        tags: ['Users'],
        summary: 'Follow a user',
        parameters: [{ $ref: '#/components/parameters/UserIdParam' }],
        responses: {
          '200': { description: 'Followed user' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Users'],
        summary: 'Unfollow a user',
        parameters: [{ $ref: '#/components/parameters/UserIdParam' }],
        responses: {
          '200': { description: 'Unfollowed user' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/users/{id}/following': {
      get: {
        tags: ['Users'],
        summary: 'List users followed by a user',
        parameters: [{ $ref: '#/components/parameters/UserIdParam' }],
        responses: {
          '200': {
            description: 'Following list',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/UserProfile' },
                },
              },
            },
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/upload': {
      post: {
        tags: ['Upload'],
        summary: 'Upload an image file',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['image'],
                properties: {
                  image: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Uploaded file URL',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['url'],
                  properties: {
                    url: { type: 'string', example: 'http://localhost:3000/uploads/1797774140-image.png' },
                  },
                },
              },
            },
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
  },
};