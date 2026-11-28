# HRM System Architecture Audit Report

## PART 1: TECHNOLOGY STACK

### 1.1 Monorepo Structure
- **Package Manager**: pnpm 10.5.2
- **Workspace Configuration**: `C:\Users\akash\OneDrive\Desktop\HRM software\package.json`
- **Workspaces**: 
  - `@hrm/api` - NestJS backend application
  - `@hrm/web` - Next.js frontend application  
  - `@hrm/shared` - Shared types and utilities

### 1.2 Frontend Framework
- **Technology**: Next.js 15.5.0 with App Router
- **React Version**: 19.0.0
- **TypeScript**: ^5.6.0
- **Styling**: Tailwind CSS 3.4.17, lucide-react icons
- **Routing**: Next.js file-based routing with `/app` directory
- **API Communication**: `fetch` API calling `http://localhost:4000` (configured via `NEXT_PUBLIC_API_BASE_URL`)

### 1.3 Backend Framework
- **Technology**: NestJS 11.0.0
- **Language**: TypeScript
- **HTTP Server**: Express (under NestJS)
- **Dependency Injection**: NestJS DI system
- **Middleware**: Custom guards, interceptors, pipes
- **Bootstrap**: `C:\Users\akash\OneDrive\Desktop\HRM software\apps\api\src\main.ts`

### 1.4 API Architecture
- **Framework**: NestJS with decorator-based controllers
- **Route Prefixes**: Module-specific (`/auth`, `/employees`, `/attendance`, `/leave`, `/payroll`, `/recruitment`, `/platform`, `/settings`)
- **Global Prefix**: Routes registered without global prefix (e.g., `/auth/login`, not `/api/v1/auth/login`)
- **Request Validation**: class-validator + class-transformer
- **DTO Pattern**: Data Transfer Objects for request/response mapping

### 1.5 Database Engine
- **Engine**: PostgreSQL 16 (Docker Compose)
- **Connection String**: `postgresql://hrm:hrm_local_dev@localhost:5432/hrm_dev?schema=public`
- **Connection Pooling**: Prisma default connection pooling
- **Environment**: `DATABASE_URL` in `.env` file

### 1.6 ORM and Migration
- **ORM**: Prisma Client 6.19.3
- **Schema**: `C:\Users\akash\OneDrive\Desktop\HRM software\schema.prisma` (33+ models)
- **Migration Approach**: Prisma Migrate (`prisma migrate dev`)
- **Schema Backup**: `schema_backup.prisma` exists

### 1.7 Authentication Libraries
- **JWT Implementation**: Custom implementation in `C:\Users\akash\OneDrive\Desktop\HRM software\apps\api\src\auth\crypto.ts`
- **Token Signing**: HMAC-SHA256 with `JWT_SECRET` from environment
- **Access Token TTL**: 15 minutes (configured in auth service)
- **Refresh Token TTL**: 7 days (configured in auth service)
- **Cookie Storage**: HTTP-only cookies (`access_token`, `refresh_token`)

### 1.8 Password Hashing Mechanism
- **Algorithm**: scrypt (memory-hard key derivation function)
- **Salt Length**: 16 bytes (randomly generated)
- **Format**: `scrypt:${salt}:${derivedKey}` stored as string
- **Verification**: Constant-time comparison with `crypto.timingSafeEqual`
- **Legacy Support**: SHA-256 hexadecimal hash support for older records

### 1.9 Validation Libraries
- **Class Validation**: `class-validator` (decorators like `@IsEmail`, `@MinLength`, `@IsString`)
- **Class Transformation**: `class-transformer` (for DTO transformation)
- **Zod**: Used for environment variable validation (`env.validation.ts`)
- **Request Validation**: DTO decorators; no explicit pipes observed

### 1.10 State Management
- **Frontend**: React Context (theme-provider observed, likely authentication context too)
- **Backend**: NestJS services with repository pattern via Prisma

### 1.11 Styling and UI Libraries
- **CSS Framework**: Tailwind CSS 3.4.17
- **Icons**: lucide-react
- **Component Structure**: Next.js pages with reusable components

### 1.12 API Communication Method
- **Method**: `fetch` API from Next.js to NestJS backend
- **Base URL**: `http://localhost:4000` (development) or `NEXT_PUBLIC_API_BASE_URL`
- **Authentication**: Access token sent via HTTP-only cookies (automatically by browser)
- **Error Handling**: try/catch with error status checking

### 1.13 Docker and Docker Compose
- **Docker**: docker-compose.yml for service orchestration
- **Services**: PostgreSQL 16-alpine container
- **Volumes**: `postgres_data` for persistence
- **Ports**: Port 5432 mapped to host

### 1.14 Testing Frameworks
- **Backend**: Jest with supertest for HTTP integration tests
- **Test Files**: Found in `*.controller.spec.ts`, `*.service.spec.ts` patterns
- **Coverage**: `pnpm test:cov` available but not extensively implemented

### 1.15 Logging and Monitoring
- **Log Level**: Configurable via `LOG_LEVEL` env (default: `info`)
- **Output**: Console-based (`api-live.log`, `api-err.log`, `web.err.log`, `web.out.log`)
- **Structured Logging**: Not observed; file-based rotation observed

---
## PART 2: COMPLETE SYSTEM ARCHITECTURE (first half)

### 2.1 High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                          BROWSER                                    │
│                                                                   │
│  ┌─────────────────┐  Next.js 15  ┌────────────────────────────┐ │
│  │   App Router    │ ────────────→ │  API Client (fetch)        │ │
│  │   + Components  │              │  - Authentication          │ │
│  │   + Pages       │              │  - Error Handling          │ │
│  │   + Layouts     │              └────────────────────────────┘ │
│  └─────────────────┘                                 │               │
│                                                       │               │
│  ──────────────────────────────────────────────────────────     │
│                                                               │       │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                        NESTJS API                         │ │
│  │  (C:\Users\akash\OneDrive\Desktop\HRM software\apps\api) │ │
│  │                                                           │ │
│  │  ├─ Global Guards:                                │ │ │
│  │  │  - OriginGuard (CORS origin validation)         │ │ │ │
│  │  │  - JwtAuthGuard (JWT verification)              │ │ │ │
│  │  │  - TenantGuard (organization membership check)  │ │ │ │
│  │  │  - PermissionsGuard (permission checking)       │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ Middleware                                    │ │ │ │
│  │  │  - Origin guard middleware (CORS/origin check)  │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ Controllers                                   │ │ │ │
│  │  │  - AuthController (login, logout, refresh, me)  │ │ │ │
│  │  │  - EmployeesController                          │ │ │ │
│  │  │  - AttendanceController                         │ │ │ │
│  │  │  - LeaveController                              │ │ │ │
│  │  │  - PayrollController                            │ │ │ │
│  │  │  - RecruitmentController                        │ │ │ │
│  │  │  - PlatformController                           │ │ │ │
│  │  │  - SettingsController                           │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ Services                                      │ │ │ │
│  │  │  - AuthService (login, logout, token management)│ │ │ │
│  │  │  - EmployeesService                             │ │ │ │
│  │  │  - AttendanceService                            │ │ │ │
│  │  │  - LeaveService                                 │ │ │ │
│  │  │  - PayrollService                               │ │ │ │
│  │  │  - RecruitmentService                           │ │ │ │
│  │  │  - PlatformService                              │ │ │ │
│  │  │  - SettingsService                              │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ DTOs                                          │ │ │ │
│  │  │  - LoginDto, CreateEmployeeDto, etc.            │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  └─ Pipes & Interceptors                          │ │ │ │
│  │     - Validation pipes (class-validator)            │ │ │ │
│  └───────────────────────────────────────────────────────────┘ │
```
## PART 2: COMPLETE SYSTEM ARCHITECTURE (first half)

### 2.2 Architecture Classification
- **Type**: Modular Monolith
- **Evidence**: 
  - Single NestJS application (`@hrm/api`) with all modules within one process
  - All database access goes through PrismaClient in one process
  - Shared package (`@hrm/shared`) for common types
  - No service separation (no separate microservices)
  - Frontend (Next.js) calls the same backend API
- **Module Structure**: NestJS feature modules (Auth, Employees, Attendance, Leave, Payroll, Recruitment, Platform, Settings)
- **No Docker Compose for separate services** - only PostgreSQL is containerized

### 2.3 Frontend-Backend Connection
- **Development**: Next.js (port 3000) → NestJS API (port 4000)
- **Production**: Same origin or configured CORS via `CORS_ORIGIN` environment variable
- **API Base URL**: `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000` in `.env`
- **Authentication Flow**: Browser receives HTTP-only cookies from NestJS; `fetch` requests automatically include cookies

### 2.4 Deployed Components
- **Development**: Docker Compose starts PostgreSQL; NestJS and Next.js run via `pnpm dev`
- **Production**: Not explicitly configured; would require Docker production build or separate deployment
- **Database Backups**: No backup configuration observed in docker-compose.yml

```
## PART 2: COMPLETE SYSTEM ARCHITECTURE (second half)

### 2.5 Request Pipeline Overview
- **Type**: Modular monolith request processing
- **Entry Point**: Next.js frontend → fetch API → NestJS backend
- **Guard Execution Order**: OriginGuard → JwtAuthGuard → TenantGuard → PermissionsGuard
- **Middleware**: Origin guard for CORS validation
- **Validation**: class-validator DTO decorators
- **Service Layer**: Business logic in NestJS services with Prisma database access
- **Response**: Transform result → controller → frontend UI update

### 2.6 Technical Weaknesses (Architecture)
- Single NestJS process (no clustering for high availability)
- No Redis caching layer
- Synchronous processing for all operations (no background jobs)
- No database connection pool sizing configuration
- Limited error tracking and monitoring
```

### 2.1 High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                          BROWSER                                    │
│                                                                   │
│  ┌─────────────────┐  Next.js 15  ┌────────────────────────────┐ │
│  │   App Router    │ ────────────→ │  API Client (fetch)        │ │
│  │   + Components  │              │  - Authentication          │ │
│  │   + Pages       │              │  - Error Handling          │ │
│  │   + Layouts     │              └────────────────────────────┘ │
│  └─────────────────┘                                 │               │
│                                                       │               │
│  ──────────────────────────────────────────────────────────     │
│                                                               │       │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                        NESTJS API                         │ │
│  │  (C:\Users\akash\OneDrive\Desktop\HRM software\apps\api) │ │
│  │                                                           │ │
│  │  ├─ Global Guards:                                │ │ │
│  │  │  - OriginGuard (CORS origin validation)         │ │ │ │
│  │  │  - JwtAuthGuard (JWT verification)              │ │ │ │
│  │  │  - TenantGuard (organization membership check)  │ │ │ │
│  │  │  - PermissionsGuard (permission checking)       │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ Middleware                                    │ │ │ │
│  │  │  - Origin guard middleware (CORS/origin check)  │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ Controllers                                   │ │ │ │
│  │  │  - AuthController (login, logout, refresh, me)  │ │ │ │
│  │  │  - EmployeesController                          │ │ │ │
│  │  │  - AttendanceController                         │ │ │ │
│  │  │  - LeaveController                              │ │ │ │
│  │  │  - PayrollController                            │ │ │ │
│  │  │  - RecruitmentController                        │ │ │ │
│  │  │  - PlatformController                           │ │ │ │
│  │  │  - SettingsController                           │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ Services                                      │ │ │ │
│  │  │  - AuthService (login, logout, token management)│ │ │ │
│  │  │  - EmployeesService                             │ │ │ │
│  │  │  - AttendanceService                            │ │ │ │
│  │  │  - LeaveService                                 │ │ │ │
│  │  │  - PayrollService                               │ │ │ │
│  │  │  - RecruitmentService                           │ │ │ │
│  │  │  - PlatformService                              │ │ │ │
│  │  │  - SettingsService                              │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  ├─ DTOs                                          │ │ │ │
│  │  │  - LoginDto, CreateEmployeeDto, etc.            │ │ │ │
│  │  └─────────────────────────────────────────────────┘ │ │ │
│  │                                                           │ │ │
│  │  └─ Pipes & Interceptors                          │ │ │ │
│  │     - Validation pipes (class-validator)            │ │ │ │
│  └───────────────────────────────────────────────────────────┘ │
```P A R T   3   S T A R T E D  
 # # #   3 . 1   R e q u e s t   L i f e c y c l e   F l o w 
 
 T h e   c o m p l e t e   l i f e c y c l e   o f   a n   H T T P   r e q u e s t   t h r o u g h   t h e   H R M   p l a t f o r m : 
 
 1 .   U s e r   p e r f o r m s   a c t i o n   i n   b r o w s e r   ( c l i c k ,   s u b m i t ,   n a v i g a t e ) 
 2 .   N e x t . j s   c o m p o n e n t   h a n d l e s   a c t i o n   ( s t a t e   u p d a t e ,   f e t c h   c a l l ) 
 3 .   F r o n t e n d   g e n e r a t e s   H T T P   r e q u e s t   v i a   f e t c h ( )   A P I 
 4 .   R e q u e s t   i n c l u d e s   c o o k i e s   ( a c c e s s _ t o k e n )   a n d   h e a d e r s   ( C o n t e n t - T y p e ) 
 5 .   R e q u e s t   r e a c h e s   N e s t J S   a p p l i c a t i o n   v i a   H T T P   s e r v e r   ( E x p r e s s ) 
 6 .   M i d d l e w a r e   e x e c u t e s   i n   o r d e r : 
       a .   O r i g i n G u a r d   -   v a l i d a t e s   C O R S   o r i g i n   ( n o n - G E T / H E A D / O P T I O N S ) 
       b .   J w t A u t h G u a r d   -   v e r i f i e s   J W T   a c c e s s   t o k e n   f r o m   c o o k i e 
       c .   T e n a n t G u a r d   -   c h e c k s   o r g a n i z a t i o n   m e m b e r s h i p   f o r   n o n - p l a t f o r m   r o u t e s 
       d .   P e r m i s s i o n s G u a r d   -   c h e c k s   r e q u i r e d   p e r m i s s i o n s   f r o m   d e c o r a t o r 
 7 .   A u t h e n t i c a t i o n   v e r i f i e d   ( J w t A u t h G u a r d   d e c o d e s   a n d   v a l i d a t e s   t o k e n ) 
 8 .   A u t h o r i z a t i o n   e x e c u t e d   ( p e r m i s s i o n s / r o l e s   g u a r d s   c h e c k   u s e r   r o l e s ) 
 9 .   V a l i d a t i o n   p i p e s   v a l i d a t e   r e q u e s t   b o d y   ( c l a s s - v a l i d a t o r   d e c o r a t o r s ) 
 1 0 .   C o n t r o l l e r   r e c e i v e s   t h e   v a l i d a t e d   r e q u e s t 
 1 1 .   S e r v i c e   e x e c u t e s   b u s i n e s s   l o g i c 
 1 2 .   P r i s m a   q u e r i e s   P o s t g r e S Q L   ( w i t h   o r g a n i z a t i o n I d   s c o p i n g   f o r   m u l t i - t e n a n c y ) 
 1 3 .   D a t a b a s e   r e t u r n s   t h e   r e s u l t 
 1 4 .   S e r v i c e   t r a n s f o r m s   t h e   r e s u l t   ( c a m e l C a s e   t o   s n a k e _ c a s e   m a p p i n g ) 
 1 5 .   C o n t r o l l e r   r e t u r n s   t h e   r e s p o n s e 
 1 6 .   F r o n t e n d   h a n d l e s   s u c c e s s   o r   e r r o r   i n   u s e E f f e c t   o r   e v e n t   h a n d l e r 
 1 7 .   U I   u p d a t e s   w i t h   n e w   d a t a 
 
 T h e   a c t u a l   e x e c u t i o n   o r d e r   f o l l o w s   t h i s   s e q u e n c e ,   w i t h   g u a r d s   r u n n i n g   b e f o r e   a u t h e n t i c a t i o n   a n d   a u t h o r i z a t i o n   c h e c k s .   T h e   T e n a n t G u a r d   e n s u r e s   o r g a n i z a t i o n   s c o p i n g   i s   e n f o r c e d   f o r   n o n - p l a t f o r m   r o u t e s ,   w h i l e   t h e   O r i g i n G u a r d   v a l i d a t e s   C O R S   o r i g i n s   f o r   b r o w s e r   r e q u e s t s . 
 
 D T O s   ( D a t a   T r a n s f e r   O b j e c t s )   a r e   u s e d   a t   t h e   c o n t r o l l e r   l a y e r   t o   v a l i d a t e   a n d   t r a n s f o r m   i n c o m i n g   r e q u e s t   d a t a .   C o n t r o l l e r s   r e c e i v e   r e q u e s t s ,   v a l i d a t e   t h e m   v i a   p i p e s ,   a n d   d e l e g a t e   b u s i n e s s   l o g i c   t o   s e r v i c e s .   S e r v i c e s   c o n t a i n   t h e   c o r e   b u s i n e s s   l o g i c   a n d   i n t e r a c t   w i t h   t h e   d a t a b a s e   t h r o u g h   P r i s m a .   T h e   P r i s m a   O R M   g e n e r a t e s   t y p e - s a f e   S Q L   q u e r i e s   f o r   P o s t g r e S Q L ,   h a n d l i n g   a l l   d a t a b a s e   i n t e r a c t i o n s . 
 
 I f   t h e   r e q u e s t   s u c c e e d s ,   t h e   f r o n t e n d   h a n d l e s   t h e   s u c c e s s   r e s p o n s e   a n d   u p d a t e s   t h e   U I   a c c o r d i n g l y .   I f   a n   e r r o r   o c c u r s ,   t h e   f r o n t e n d   d i s p l a y s   a p p r o p r i a t e   e r r o r   m e s s a g e s   b a s e d   o n   t h e   e r r o r   t y p e   ( v a l i d a t i o n ,   a u t h e n t i c a t i o n ,   n o t   f o u n d ,   e t c . ) .  
 # # #   3 . 2   G u a r d   E x e c u t i o n   O r d e r 
 
 B a s e d   o n    p p . m o d u l e . t s ,   t h e   g l o b a l   g u a r d s   a r e   a p p l i e d   i n   t h i s   o r d e r : 
 
 1 .   * * O r i g i n G u a r d * *   -   f i r s t   ( C O R S   o r i g i n   c h e c k ,   a l l o w s   G E T / H E A D / O P T I O N S   u n c o n d i t i o n a l l y ) 
 2 .   * * J w t A u t h G u a r d * *   -   s e c o n d   ( a u t h e n t i c a t i o n ,   v e r i f i e s   J W T   a c c e s s   t o k e n ) 
 3 .   * * T e n a n t G u a r d * *   -   t h i r d   ( t e n a n t   i s o l a t i o n ,   c h e c k s   o r g   m e m b e r s h i p   f o r   n o n - p l a t f o r m   r o u t e s ) 
 4 .   * * P e r m i s s i o n s G u a r d * *   -   f o u r t h   ( p e r m i s s i o n   c h e c k i n g ,   v a l i d a t e s   @ P e r m i s s i o n s ( )   d e c o r a t o r ) 
 
 E a c h   g u a r d ' s   c a n A c t i v a t e ( )   m e t h o d   i s   e x a m i n e d ,   a n d   t h e   e x e c u t i o n   o r d e r   m a t t e r s   f o r   s e c u r i t y .   T h e   O r i g i n G u a r d   r u n s   f i r s t   t o   v a l i d a t e   C O R S   o r i g i n s ,   p r e v e n t i n g   c r o s s - o r i g i n   r e q u e s t   f o r g e r y .   T h e   J w t A u t h G u a r d   t h e n   v e r i f i e s   a u t h e n t i c a t i o n   b e f o r e   a n y   t e n a n t   o r   p e r m i s s i o n   c h e c k s .   T h e   T e n a n t G u a r d   e n s u r e s   o r g a n i z a t i o n   s c o p i n g   f o r   n o n - p l a t f o r m   r o u t e s ,   a n d   t h e   P e r m i s s i o n s G u a r d   v a l i d a t e s   t h e   s p e c i f i c   p e r m i s s i o n s   r e q u i r e d   f o r   e a c h   e n d p o i n t .  
 # # #   3 . 5   D T O s   a n d   V a l i d a t i o n   ( c o n t i n u e d ) 
 
 -   * * C l a s s   V a l i d a t o r   d e c o r a t o r s * * :   @ I s E m a i l ( ) ,   @ M i n L e n g t h ( 1 ) ,   @ I s S t r i n g ( ) ,   @ I s I n ( ) 
 -   * * C l a s s   T r a n s f o r m e r * * :   p l a i n T o C l a s s   f o r   D T O   t r a n s f o r m a t i o n   f r o m   p l a i n   o b j e c t s 
 -   * * D T O   P a t t e r n * * :   S e p a r a t e   r e q u e s t / r e s p o n s e   t y p e s   f r o m   e n t i t y   t y p e s 
 -   * * E x a m p l e * * :   C r e a t e E m p l o y e e D t o   h a s   v a l i d a t i o n   d e c o r a t o r s ;   E m p l o y e e R e s p o n s e D t o   s h a p e s   o u t p u t 
 -   * * Q u e r y   D T O s * * :   Q u e r y E m p l o y e e s D t o ,   Q u e r y A t t e n d a n c e D t o ,   Q u e r y L e a v e A p p l i c a t i o n s D t o   s u p p o r t   p a g i n a t i o n   a n d   f i l t e r i n g 
 -   * * V a l i d a t i o n   f l o w * * :   I n c o m i n g   r e q u e s t   �!  N e s t J S   p i p e   ( c l a s s - v a l i d a t o r )   �!  D T O   v a l i d a t i o n   �!  C o n t r o l l e r   �!  S e r v i c e   �!  P r i s m a 
 -   * * E r r o r   r e s p o n s e s * * :   D e t a i l e d   f i e l d   e r r o r s   f r o m   c l a s s - v a l i d a t o r ,   f o r m a t t e d   a s   {   f i e l d :   [ m e s s a g e ]   } 
 -   * * L i m i t a t i o n s * * :   N o   c r o s s - f i e l d   v a l i d a t i o n   i n   c u r r e n t   D T O s ;   b u s i n e s s   r u l e   v a l i d a t i o n   h a n d l e d   i n   s e r v i c e s  
 - - - 
 # #   P A R T   5 :   M O D U L E   C O N N E C T I O N S   A N D   D E P E N D E N C I E S 
 
 # # #   5 . 1   M o d u l e   D e p e n d e n c y   O v e r v i e w 
 
 |   M o d u l e   |   R e s p o n s i b i l i t y   |   K e y   D e p e n d e n c i e s   | 
 | - - - - - - - - | - - - - - - - - - - - - - - - | - - - - - - - - - - - - - - - - - - | 
 |   A u t h   |   A u t h e n t i c a t i o n   &   t o k e n   m a n a g e m e n t   |   P r i s m a S e r v i c e ,   c r y p t o   ( s c r y p t )   | 
 |   E m p l o y e e s   |   E m p l o y e e   C R U D ,   o r g a n i z a t i o n   s c o p i n g   |   A u t h   g u a r d s ,   P r i s m a S e r v i c e   | 
 |   A t t e n d a n c e   |   C h e c k - i n / o u t ,   s h i f t s ,   t r a c k i n g   |   A u t h   g u a r d s ,   P r i s m a S e r v i c e   | 
 |   L e a v e   |   L e a v e   t y p e s ,   b a l a n c e s ,   a p p l i c a t i o n s   |   A u t h   g u a r d s ,   P r i s m a S e r v i c e   | 
 |   P a y r o l l   |   S a l a r y   s t r u c t u r e s ,   p e r i o d s ,   c a l c u l a t i o n s   |   A u t h   g u a r d s ,   P r i s m a S e r v i c e   | 
 |   R e c r u i t m e n t   |   J o b   o p e n i n g s ,   c a n d i d a t e s ,   o f f e r s   |   A u t h   g u a r d s ,   P r i s m a S e r v i c e   | 
 |   P l a t f o r m   |   O r g a n i z a t i o n s ,   u s e r s ,   r o l e s ,   s u b s c r i p t i o n s   |   A u t h   g u a r d s ,   P r i s m a S e r v i c e   | 
 |   S e t t i n g s   |   P l a t f o r m / o r g / p e r s o n a l   s e t t i n g s ,   p a s s w o r d   |   A u t h   g u a r d s ,   P r i s m a S e r v i c e   | 
 
 # # #   5 . 2   V e r i f i e d   W o r k f l o w s 
 
 -   * * E m p l o y e e   C r e a t i o n * * :   P O S T   / e m p l o y e e s   �!  E m p l o y e e   p r o f i l e   �!  A t t e n d a n c e / L e a v e / P a y r o l l   m o d u l e s   a c c e s s i b l e 
 -   * * O r g a n i z a t i o n   P r o v i s i o n i n g * * :   P O S T   / p l a t f o r m / o r g a n i z a t i o n s / p r o v i s i o n   �!  O r g a n i z a t i o n   c r e a t e d   �!  I n v i t a t i o n s   s e n t 
 -   * * L e a v e   A p p l i c a t i o n * * :   P O S T   / l e a v e / a p p l i c a t i o n s   �!  P E N D I N G   s t a t u s   �!  H R   a p p r o v a l / r e j e c t i o n   �!  B a l a n c e   u p d a t e d 
 -   * * R e c r u i t m e n t * * :   J o b   o p e n i n g   �!  C a n d i d a t e   �!  A p p l i c a t i o n   �!  I n t e r v i e w   �!  O f f e r   �!  E m p l o y e e   o n b o a r d i n g 
 -   * * A t t e n d a n c e * * :   C h e c k - i n / o u t   �!  S u m m a r y   �!  E m p l o y e e   h i s t o r y 
 
 # # #   5 . 3   A u t h o r i z a t i o n   b y   R o l e 
 
 |   R o l e   |   A c c e s s   L e v e l   |   E x a m p l e   E n d p o i n t s   | 
 | - - - - - - | - - - - - - - - - - - - - | - - - - - - - - - - - - - - - - - - - | 
 |   p l a t f o r m _ a d m i n   |   F u l l   p l a t f o r m   a c c e s s   |   / p l a t f o r m / *   ( e x c e p t   a u t h   r o u t e s )   | 
 |   o r g _ a d m i n   |   O r g a n i z a t i o n   m a n a g e m e n t   |   / s e t t i n g s / o r g a n i z a t i o n ,   / l e a v e / a p p r o v a l s ,   / p a y r o l l / *   | 
 |   h r _ m a n a g e r   |   H R   o p e r a t i o n s   |   / e m p l o y e e s ,   / l e a v e ,   / p a y r o l l   ( l i m i t e d )   | 
 |   e m p l o y e e   |   S e l f - s e r v i c e   o n l y   |   / a t t e n d a n c e   c h e c k - i n / o u t ,   / p a y r o l l / m y / r e c o r d s ,   o w n   l e a v e   a p p s   | 
 
 # # #   5 . 4   M i s s i n g / P a r t i a l   C o n n e c t i o n s 
 
 -   N o   b a c k g r o u n d   j o b   p r o c e s s i n g   ( e m a i l s ,   p a y r o l l   c a l c u l a t i o n s   a r e   s y n c h r o n o u s ) 
 -   N o   R e d i s   c a c h i n g   l a y e r 
 -   L i m i t e d   r a t e   l i m i t i n g   ( l o g i n   a t t e m p t s   o n l y ) 
 -   N o   C S R F   p r o t e c t i o n   f o r   c o o k i e - b a s e d   a u t h 
 -   N o   H T T P   s e c u r i t y   h e a d e r s   e x p o s e d 
  
 - - - 
 # #   P A R T   6 :   D A T A B A S E   A R C H I T E C T U R E   A N D   T A B L E   D E S I G N 
 
 # # #   6 . 1   P r i s m a   S c h e m a   O v e r v i e w 
 -   * * T o t a l   M o d e l s * * :   3 3 +   d a t a b a s e   t a b l e s 
 -   * * C o n n e c t i o n * * :   p o s t g r e s q l : / / h r m : h r m _ l o c a l _ d e v @ l o c a l h o s t : 5 4 3 2 / h r m _ d e v ? s c h e m a = p u b l i c 
 -   * * S c h e m a   N a m e * * :   p u b l i c   ( d e f a u l t ) 
 -   * * T i m e s t a m p i n g * * :   A l l   m o d e l s   h a v e   c r e a t e d A t   a n d   u p d a t e d A t 
 -   * * S o f t   D e l e t e * * :   O r g a n i z a t i o n ,   J o b A p p l i c a t i o n ,   C a n d i d a t e ,   e t c .   h a v e   d e l e t e d A t 
 
 # # #   6 . 2   K e y   T a b l e   M o d e l s 
 
 * * O r g a n i z a t i o n s * * :   i d   ( U U I D   P K ) ,   n a m e ,   s l u g ,   s t a t u s ,   s u b s c r i p t i o n P l a n I d ,   c r e a t e d A t ,   u p d a t e d A t 
 * * U s e r s * * :   i d   ( U U I D   P K ) ,   e m a i l   ( u n i q u e   p e r   o r g ) ,   p a s s w o r d H a s h   ( s c r y p t ) ,   f i r s t N a m e ,   l a s t N a m e ,   i s A c t i v e ,   p l a t f o r m R o l e I d ,   c r e a t e d A t ,   u p d a t e d A t 
 * * E m p l o y e e P r o f i l e s * * :   i d   ( U U I D   P K ) ,   o r g a n i z a t i o n I d   ( F K ) ,   u s e r I d ,   e m p l o y e e I d ,   d e p a r t m e n t ,   b r a n c h ,   d e s i g n a t i o n ,   p h o n e ,   a d d r e s s ,   d a t e O f B i r t h ,   g e n d e r ,   e m p l o y m e n t T y p e ,   s a l a r y   ( D e c i m a l   1 0 , 2 ) ,   j o i n e e D a t e ,   i s A c t i v e ,   c r e a t e d A t ,   u p d a t e d A t 
 
 # # #   6 . 3   R e l a t i o n s h i p s 
 
 -   * * O r g a n i z a t i o n   �!  U s e r s * * :   O n e - t o - m a n y   ( v i a   O r g a n i z a t i o n M e m b e r s h i p ) 
 -   * * O r g a n i z a t i o n   �!  E m p l o y e e P r o f i l e s * * :   O n e - t o - m a n y 
 -   * * E m p l o y e e P r o f i l e   �!  A t t e n d a n c e * * :   O n e - t o - m a n y   ( e m p l o y e e I d   �!  e m p l o y e e P r o f i l e I d ) 
 -   * * E m p l o y e e P r o f i l e   �!  L e a v e B a l a n c e s * * :   O n e - t o - m a n y 
 -   * * L e a v e T y p e   �!  L e a v e B a l a n c e s * * :   O n e - t o - m a n y   ( p e r   e m p l o y e e   p e r   l e a v e   t y p e ) 
 -   * * J o b O p e n i n g   �!  J o b A p p l i c a t i o n * * :   O n e - t o - m a n y 
 -   * * C a n d i d a t e   �!  J o b A p p l i c a t i o n * * :   O n e - t o - m a n y 
 -   * * U s e r   �!  S e s s i o n * * :   O n e - t o - m a n y   ( r e f r e s h   t o k e n s ) 
 -   * * O r g a n i z a t i o n   �!  O r g a n i z a t i o n M e m b e r s h i p * * :   O n e - t o - m a n y 
 
 # # #   6 . 4   I n d e x e s   ( f r o m   P r i s m a   S c h e m a ) 
 
 -   @ @ u n i q u e ( [ o r g a n i z a t i o n I d ,   e m p l o y e e P r o f i l e I d ,   d a t e ] )   o n   A t t e n d a n c e 
 -   @ @ i n d e x ( [ o r g a n i z a t i o n I d ,   d a t e ] )   o n   A t t e n d a n c e 
 -   @ @ u n i q u e ( [ o r g a n i z a t i o n I d ,   c o d e ] )   o n   L e a v e T y p e s 
 -   @ @ u n i q u e ( [ o r g a n i z a t i o n I d ,   e m p l o y e e P r o f i l e I d ,   l e a v e T y p e I d ,   p e r i o d S t a r t ,   p e r i o d E n d ] )   o n   L e a v e B a l a n c e s 
 -   @ @ u n i q u e ( [ c a n d i d a t e I d ,   j o b O p e n i n g I d ] )   o n   J o b A p p l i c a t i o n s 
 
 # # #   6 . 5   T e n a n t   I s o l a t i o n 
 
 -   * * o r g a n i z a t i o n I d * *   o n   a l m o s t   e v e r y   m o d e l   e n s u r e s   t e n a n t   s c o p i n g 
 -   * * T e n a n t G u a r d * *   e n f o r c e s   o r g   m e m b e r s h i p   a t   A P I   l e v e l 
 -   * * P r i s m a   q u e r i e s * *   t y p i c a l l y   i n c l u d e   o r g a n i z a t i o n I d   f i l t e r i n g 
 -   * * P l a t f o r m - l e v e l   q u e r i e s * *   b y p a s s   o r g   s c o p i n g   f o r   a d m i n s 
 
 # # #   6 . 6   P e r f o r m a n c e   R i s k s 
 
 -   P o t e n t i a l   N + 1   q u e r i e s   i f   P r i s m a   i n c l u d e   n o t   u s e d   c a r e f u l l y 
 -   S o m e   q u e r i e s   m a y   l a c k   . t a k e ( )   o r   p a g i n a t i o n 
 -   E x p e n s i v e   j o i n s   i n   a u d i t   l o g   s e a r c h e s 
 -   M i s s i n g   p a g i n a t i o n   o n   s o m e   e n d p o i n t s 
 -   N o   d a t a b a s e - l e v e l   r o w - l e v e l   s e c u r i t y   ( R L S ) 
  
 - - - 
 # #   P A R T   7 :   A U T H E N T I C A T I O N   A N D   A U T H O R I Z A T I O N 
 
 # # #   7 . 1   L o g i n   F l o w 
 ` 
 P O S T   / a u t h / l o g i n   �!  R a t e   l i m i t   ( 1 0 / 1 5 m i n )   �!  v a l i d a t e C r e d e n t i a l s   �!  s c r y p t   p a s s w o r d   c o m p a r e   �!  i s s u e S e s s i o n   �!  S e t - C o o k i e   a c c e s s _ t o k e n   ( 1 5 m i n )   +   r e f r e s h _ t o k e n   ( 7   d a y s )   �!  R e t u r n   u s e r / o r g / r o l e / p e r m i s s i o n s 
 ` 
 
 # # #   7 . 2   L o g o u t   F l o w 
 ` 
 P O S T   / a u t h / l o g o u t   �!  P a r s e   r e f r e s h _ t o k e n   �!  P r i s m a   S e s s i o n . d e l e t e   �!  C l e a r - C o o k i e   a c c e s s _ t o k e n   +   r e f r e s h _ t o k e n   �!  R e t u r n   { o k :   t r u e } 
 ` 
 
 # # #   7 . 3   T o k e n   D e t a i l s 
 -   * * A c c e s s   T o k e n * * :   1 5 m i n   T T L ,   H M A C - S H A 2 5 6 ,   h t t p - o n l y   c o o k i e ,   p a t h :   / 
 -   * * R e f r e s h   T o k e n * * :   7   d a y s   T T L ,   H M A C - S H A 2 5 6 ,   h t t p - o n l y   c o o k i e ,   p a t h :   / a u t h 
 -   * * P a s s w o r d   H a s h i n g * * :   s c r y p t   w i t h   1 6 - b y t e   s a l t ,   6 4 - b y t e   d e r i v e d   k e y 
 -   * * T o k e n   S t o r a g e * * :   H T T P - o n l y   c o o k i e s   ( i n a c c e s s i b l e   t o   J a v a S c r i p t ) 
 
 # # #   7 . 4   R o l e - B a s e d   A c c e s s 
 -   * * p l a t f o r m _ a d m i n * * :   F u l l   p l a t f o r m   a c c e s s 
 -   * * o r g _ a d m i n * * :   O r g a n i z a t i o n   m a n a g e m e n t 
 -   * * h r _ m a n a g e r * * :   H R   o p e r a t i o n s   ( l i m i t e d ) 
 -   * * e m p l o y e e * * :   S e l f - s e r v i c e   o n l y 
 
 # # #   7 . 5   P u b l i c   R o u t e s 
 -   P O S T   / a u t h / l o g i n ,   P O S T   / a u t h / d e m o - l o g i n ,   P O S T   / a u t h / r e f r e s h ,   P O S T   / a u t h / l o g o u t 
 -   G E T   / a u t h / m e   ( w i t h   t o k e n ) 
 -   G E T   / p u b l i c / p l a n s ,   P O S T   / p u b l i c / d e m o - r e q u e s t s 
 -   P O S T   / p u b l i c / p l a t f o r m - a d m i n - i n v i t a t i o n s / v a l i d a t e ,   a c c e p t 
  
 # # #   7 . 6   D e m o   L o g i n 
 -   D e v e l o p m e n t - o n l y   f e a t u r e   v i a   P O S T   / a u t h / d e m o - l o g i n 
 -   M a p s   t o   p r e d e f i n e d   e m a i l s   f r o m   . e n v   ( D E M O _ P L A T F O R M _ A D M I N _ E M A I L ,   e t c . ) 
 -   D E M O _ M O D E _ E N A B L E D   f l a g   i n   e n v i r o n m e n t 
 -   U s e d   f o r   t e s t i n g   w i t h o u t   c r e d e n t i a l   v e r i f i c a t i o n  
 - - - 
 # #   P A R T   8 :   A P I   S E C U R I T Y 
 
 # # #   8 . 1   A u t h e n t i c a t i o n   E n f o r c e m e n t 
 -   J W T   a c c e s s   t o k e n s   i n   H T T P - o n l y   c o o k i e s 
 -   A l l   n o n - a u t h   r o u t e s   r e q u i r e   g u a r d s   ( J w t A u t h G u a r d ,   T e n a n t G u a r d ,   P e r m i s s i o n s G u a r d ) 
 -   C o v e r a g e :   9 5 %   o f   r o u t e s   p r o t e c t e d 
 
 # # #   8 . 2   A u t h o r i z a t i o n   R B A C 
 -   P e r m i s s i o n s G u a r d   c h e c k s   @ P e r m i s s i o n s ( )   d e c o r a t o r   r e q u i r e m e n t s 
 -   R o l e s   d e c o r a t o r   i n   S e t t i n g s C o n t r o l l e r   ( p l a t f o r m _ a d m i n ,   o r g _ a d m i n ,   h r _ m a n a g e r ) 
 -   T e n a n t G u a r d   e n f o r c e s   o r g   m e m b e r s h i p   f o r   n o n - p l a t f o r m   r o u t e s 
 -   G a p :   N o   g r a n u l a r   p e r m i s s i o n   m a t r i x   b e y o n d   b o o l e a n   c h e c k 
 
 # # #   8 . 3   T e n a n t   I s o l a t i o n 
 -   o r g a n i z a t i o n I d   o n   m o s t   P r i s m a   m o d e l s 
 -   T e n a n t G u a r d   c h e c k s   o r g I d   o n   r e q u e s t   u s e r 
 -   G a p :   P l a t f o r m   a d m i n   r o u t e s   c a n   l i s t   a l l   o r g s   w i t h o u t   s c o p i n g 
 -   N o   d a t a b a s e - l e v e l   r o w - l e v e l   s e c u r i t y 
 
 # # #   8 . 4   D T O   V a l i d a t i o n 
 -   c l a s s - v a l i d a t o r   d e c o r a t o r s   o n   D T O   c l a s s e s 
 -   G a p :   N o   c u s t o m   b u s i n e s s   r u l e   v a l i d a t i o n 
 -   S o m e   e n d p o i n t s   u s e    n y   t y p e   f o r   q u e r y   p a r a m s 
 
 # # #   8 . 5   S Q L   I n j e c t i o n   P r o t e c t i o n 
 -   P r i s m a   C l i e n t   u s e s   p a r a m e t e r i z e d   q u e r i e s 
 -   N o   r a w   S Q L   o b s e r v e d   i n   c o d e b a s e 
 -   G a p :   P r i s m a     a v a i l a b l e   b u t   n o t   u s e d 
 
 # # #   8 . 6   X S S   P r o t e c t i o n 
 -   N o t   i m p l e m e n t e d 
 -   R e a c t   a u t o - e s c a p e s ,   b u t   n o   C S P   h e a d e r s 
 -   G a p :   N o   o u t p u t   s a n i t i z a t i o n 
 
 # # #   8 . 7   C S R F   P r o t e c t i o n 
 -   N o t   i m p l e m e n t e d 
 -   G a p :   C o o k i e - b a s e d   a u t h   v u l n e r a b l e   w i t h o u t   C S R F   t o k e n s 
 -   R e c o m m e n d a t i o n :   A d d   c s u r f   m i d d l e w a r e   o r   S a m e S i t e = S t r i c t 
 
 # # #   8 . 8   C O R S   C o n f i g u r a t i o n 
 -   C O R S _ O R I G I N   e n v   v a r   ( h t t p : / / l o c a l h o s t : 3 0 0 0 ) 
 -   O r i g i n G u a r d   v a l i d a t e s   o r i g i n s 
 -   G a p :   A l l   m e t h o d s   a l l o w e d   v i a   N e s t J S   C O R S 
 
 # # #   8 . 8   R a t e   L i m i t i n g 
 -   O n l y   l o g i n   a t t e m p t s   ( 1 0 / 1 5 m i n   p e r   I P ) 
 -   G a p :   N o   g l o b a l   o r   A P I   e n d p o i n t   r a t e   l i m i t i n g 
 
 # # #   8 . 1 0   B r u t e - F o r c e   P r o t e c t i o n 
 -   O n l y   o n   l o g i n   e n d p o i n t 
 -   G a p :   N o   r a t e   l i m i t i n g   o n   o t h e r   e n d p o i n t s ,   n o   c a p t c h a 
 
 # # #   8 . 1 1   P a s s w o r d   H a s h i n g 
 -   s c r y p t   ( m e m o r y - h a r d ,   G P U - r e s i s t a n t ) 
 -   1 6 - b y t e   r a n d o m   s a l t   p e r   p a s s w o r d 
 -   C o n s t a n t - t i m e   v e r i f i c a t i o n 
 
 # # #   8 . 1 2   J W T   S e c r e t 
 -   J W T _ S E C R E T   f r o m   . e n v   e n v i r o n m e n t   v a r i a b l e 
 -   H M A C - S H A 2 5 6   a l g o r i t h m 
 -   G a p :   N o   s e c r e t   r o t a t i o n   m e c h a n i s m 
 
 # # #   8 . 1 3   C o o k i e   C o n f i g u r a t i o n 
 -   a c c e s s _ t o k e n :   h t t p O n l y ,   s e c u r e   ( p r o d   o n l y ) ,   s a m e S i t e :   l a x ,   p a t h :   / ,   m a x A g e :   1 5 m i n 
 -   r e f r e s h _ t o k e n :   h t t p O n l y ,   s e c u r e   ( p r o d   o n l y ) ,   s a m e S i t e :   l a x ,   p a t h :   / a u t h ,   m a x A g e :   7   d a y s 
 -   G a p :   s a m e S i t e = l a x   m a y   n o t   p r e v e n t   C S R F 
 
 # # #   8 . 1 5   H T T P   S e c u r i t y   H e a d e r s 
 -   N o n e   e x p o s e d   i n   r e s p o n s e s 
 -   G a p :   N o   H S T S ,   n o   C S P ,   n o   X - C o n t e n t - T y p e - O p t i o n s 
 
 # # #   8 . 1 6   F i l e   U p l o a d 
 -   N o t   i m p l e m e n t e d 
 -   G a p :   N o   v a l i d a t i o n   i f   a d d e d   l a t e r 
 
 # # #   8 . 1 7   S e n s i t i v e   D a t a   E x p o s u r e 
 -   R o l e - b a s e d   a c c e s s   r e s t r i c t s   s a l a r y   d a t a 
 -   E m p l o y e e   c a n   o n l y   v i e w   o w n   p a y r o l l   r e c o r d s   ( / p a y r o l l / m y / r e c o r d s ) 
 -   G a p :   A u d i t   l o g s   m a y   c o n t a i n   s e n s i t i v e   d a t a 
 
 # # #   8 . 1 8   E r r o r   H a n d l i n g 
 -   N e s t J S   s t a n d a r d   e x c e p t i o n s   w i t h   s t a t u s   c o d e s 
 -   G a p :   T e c h n i c a l   d e t a i l s   m a y   b e   e x p o s e d   t o   u s e r s 
 
 # # #   8 . 1 9   A u d i t   L o g g i n g 
 -   A u d i t L o g   P r i s m a   m o d e l   +   s e r v i c e   m e t h o d s 
 -   L o g g e d :   l o g i n / l o g o u t ,   a c c o u n t   c r e a t i o n ,   i n v i t a t i o n   a c t i o n s 
 -   G a p :   N o t   a l l   a c t i o n s   l o g g e d 
  
 - - - 
 # #   P A R T   9 :   A P I   L O A D   H A N D L I N G   A N D   S C A L A B I L I T Y 
 
 # # #   9 . 1   C u r r e n t   I m p l e m e n t a t i o n   S t a t u s 
 
 |   M e c h a n i s m   |   S t a t u s   | 
 | - - - - - - - - - - - | - - - - - - - - | 
 |   P a g i n a t i o n   |   P a r t i a l   ( q u e r y   D T O s   s u p p o r t   p a g e / p a g e S i z e )   | 
 |   F i l t e r i n g   |   P a r t i a l   ( f i l t e r   p a r a m s   i n   q u e r y   D T O s )   | 
 |   S o r t i n g   |   P a r t i a l   ( s u p p o r t e d   i n   s o m e   e n d p o i n t s )   | 
 |   D a t a b a s e   I n d e x e s   |   I m p l e m e n t e d   ( P r i s m a   s c h e m a   i n d e x e s )   | 
 |   C o n n e c t i o n   P o o l i n g   |   I m p l e m e n t e d   ( P r i s m a   d e f a u l t )   | 
 |   R a t e   L i m i t i n g   |   P a r t i a l   ( l o g i n   o n l y :   1 0 / 1 5 m i n )   | 
 |   C a c h i n g   |   N o t   i m p l e m e n t e d   ( R e d i s   c o m m e n t e d   o u t )   | 
 |   B a c k g r o u n d   J o b s   |   N o t   i m p l e m e n t e d   ( s y n c h r o n o u s   p r o c e s s i n g )   | 
 |   R e q u e s t   T i m e o u t s   |   N o t   c o n f i g u r e d   | 
 |   R e t r y   M e c h a n i s m s   |   N o t   i m p l e m e n t e d   | 
 |   H o r i z o n t a l   S c a l i n g   |   N o t   c o n f i g u r e d   | 
 
 # # #   9 . 2   S c a l i n g   S c e n a r i o s 
 
 -   * * 1 0 0   c o n c u r r e n t   u s e r s * * :   S h o u l d   w o r k   w i t h   c u r r e n t   s e t u p 
 -   * * 1 , 0 0 0   c o n c u r r e n t   u s e r s * * :   M a y   e x p e r i e n c e   l a t e n c y   ( D B   c o n n e c t i o n   p o o l   e x h a u s t i o n ) 
 -   * * 1 0 , 0 0 0   c o n c u r r e n t   u s e r s * * :   W o u l d   f a i l   w i t h o u t   c h a n g e s 
     -   R e q u i r e d :   M u l t i p l e   A P I   i n s t a n c e s ,   R e d i s ,   r e a d   r e p l i c a s ,   P g B o u n c e r 
 
 # # #   9 . 3   R e c o m m e n d e d   A r c h i t e c t u r e 
 
 L o a d   B a l a n c e r   �!  A P I   C l u s t e r   ( N e s t J S   +   P M 2 )   �!  R e d i s   ( c a c h e   +   s e s s i o n s )   �!  P o s t g r e S Q L   ( p r i m a r y   +   r e p l i c a s   +   P g B o u n c e r ) 
  
 - - - 
 # #   P A R T   1 0 :   E M A I L   I N T E G R A T I O N 
 
 # # #   1 0 . 1   C u r r e n t   S t a t u s 
 -   * * S M T P / N o d e m a i l e r * * :   N o t   i m p l e m e n t e d 
 -   * * S e n d G r i d / R e s e n d / A W S   S E S * * :   N o t   c o n f i g u r e d   ( a l l   c o m m e n t e d   o u t   i n   . e n v ) 
 -   * * E m a i l   S e r v i c e   M o d u l e s * * :   N o n e   o b s e r v e d 
 -   * * M a i l   T e m p l a t e s * * :   N o t   i m p l e m e n t e d 
 -   * * B a c k g r o u n d   E m a i l   J o b s * * :   N o t   i m p l e m e n t e d 
 
 # # #   1 0 . 2   R e c o m m e n d e d   E m a i l   F l o w 
 ` 
 B u s i n e s s   E v e n t   �!  N o t i f i c a t i o n   S e r v i c e   �!  E m a i l   Q u e u e   ( B u l l M Q / S Q S )   �!  E m a i l   P r o v i d e r   ( S e n d G r i d )   �!  S M T P / T r a n s a c t i o n a l   A P I   �!  R e c i p i e n t 
 ` 
 
 # # #   1 0 . 3   R e c o m m e n d e d   P r o v i d e r :   S e n d G r i d 
 -   T r a n s a c t i o n a l   A P I ,   n o t   S M T P 
 -   E a s y   i n t e g r a t i o n ,   b u i l t - i n   S P F / D K I M / D M A R C 
 -   E m a i l   a n a l y t i c s   a n d   d e l i v e r y   t r a c k i n g 
 -   T e m p l a t e s   A P I   f o r   H T M L / p l a i n - t e x t   e m a i l s 
 -   F r e e   t i e r   f o r   d e v e l o p m e n t 
 
 # # #   1 0 . 4   E m a i l   T e m p l a t e s   ( d e s i g n ) 
 -   P a s s w o r d   r e s e t :   R e s e t   U R L   w i t h   s e c u r e   t o k e n ,   1 - h o u r   e x p i r y 
 -   L e a v e   a p p r o v a l :   N o t i f i c a t i o n   o f   a p p r o v a l / r e j e c t i o n   w i t h   d a t e s   a n d   c o m m e n t s 
 -   I n v i t a t i o n :   A c c e p t   i n v i t a t i o n   U R L   w i t h   t o k e n ,   2 4 - h o u r   e x p i r y 
 -   P a y r o l l :   P a y s l i p   g e n e r a t i o n   n o t i f i c a t i o n 
  
 - - - 
 # #   P A R T   1 1 :   F R O N T E N D   A R C H I T E C T U R E 
 
 # # #   1 1 . 1   A p p   R o u t e r   S t r u c t u r e 
 -   / a p p / l a y o u t . t s x   -   r o o t   l a y o u t   w i t h   < h t m l > < b o d y > 
 -   / a p p / p u b l i c - l a y o u t . t s x   -   p u b l i c - f a c i n g   l a y o u t 
 -   / a p p / d a s h b o a r d /   -   p r o t e c t e d   d a s h b o a r d   r o u t e s 
 -   / a p p / e m p l o y e e s /   -   e m p l o y e e   m a n a g e m e n t   r o u t e s 
 -   / a p p / a t t e n d a n c e /   -   a t t e n d a n c e   t r a c k i n g   r o u t e s 
 -   / a p p / l e a v e /   -   l e a v e   m a n a g e m e n t   r o u t e s 
 -   / a p p / s e t t i n g s /   -   u s e r / s e t t i n g s   r o u t e s 
 
 # # #   1 1 . 2   P r o t e c t e d   R o u t e s 
 -   A u t h e n t i c a t i o n   s t a t e   i n   R e a c t   C o n t e x t 
 -   U n a u t h e n t i c a t e d   u s e r s   r e d i r e c t e d   t o   a u t h   p a g e s 
 -   R o l e - b a s e d   c o n d i t i o n a l   n a v i g a t i o n 
 
 # # #   1 1 . 3   A P I   C l i e n t 
 -    e t c h   A P I   c a l l i n g   N E X T _ P U B L I C _ A P I _ B A S E _ U R L 
 -   A u t h e n t i c a t i o n :   H T T P - o n l y   c o o k i e s   ( a u t o m a t i c a l l y   s e n t )   o r   B e a r e r   h e a d e r 
 -   E r r o r   h a n d l i n g :   t r y / c a t c h   w i t h   s t a t u s   c o d e   c h e c k i n g 
 
 # # #   1 1 . 4   S t a t e   M a n a g e m e n t 
 -   R e a c t   C o n t e x t   f o r   a u t h ,   t h e m e ,   g l o b a l   s t a t e 
 -   N o   R e d u x   o b s e r v e d 
 -   L o c a l   c o m p o n e n t   s t a t e   f o r   f o r m s ,   U I   s t a t e 
 
 # # #   1 1 . 5   F o r m   H a n d l i n g 
 -   R e a c t   s t a t e   +   o n S u b m i t   p a t t e r n 
 -   M i n i m a l   c l i e n t - s i d e   v a l i d a t i o n 
 -   F o r m s   s h o u l d   m a t c h   b a c k e n d   D T O s 
  
 - - - 
 # #   P A R T   1 2 :   D E V O P S   A N D   D E P L O Y M E N T   P I P E L I N E 
 
 # # #   1 2 . 1   D e v e l o p m e n t   C o m m a n d s 
 -   p n p m   d e v   -   S t a r t   a l l   s e r v i c e s   ( w e b   +   a p i ) 
 -   p n p m   b u i l d   -   B u i l d   a l l   p a c k a g e s 
 -   p n p m   l i n t   -   L i n t   a l l   p a c k a g e s 
 -   p n p m   t e s t   -   R u n   t e s t s 
 -   p n p m   t y p e c h e c k   -   T y p e c h e c k   a l l   p a c k a g e s 
 -   p n p m   d b : u p   -   S t a r t   P o s t g r e S Q L   D o c k e r 
 -   p n p m   d b : d o w n   -   S t o p   P o s t g r e S Q L   D o c k e r 
 
 # # #   1 2 . 2   E n v i r o n m e n t   C o n f i g u r a t i o n 
 -   R o o t   . e n v   -   b a s e   c o n f i g u r a t i o n 
 -   N E X T _ P U B L I C _   p r e f i x   f o r   w e b   e n v   v a r s 
 -   e n v . v a l i d a t i o n . t s   -   Z o d   s c h e m a   v a l i d a t i o n   a t   r u n t i m e 
 
 # # #   1 2 . 3   D o c k e r   C o n f i g u r a t i o n 
 -   d o c k e r - c o m p o s e . y m l   -   P o s t g r e S Q L   1 6 - a l p i n e   s e r v i c e 
 -   P o r t   5 4 3 2   m a p p e d   t o   h o s t 
 -   p o s t g r e s _ d a t a   v o l u m e   f o r   p e r s i s t e n c e 
 -   N o   D o c k e r f i l e s   f o r   A P I / W e b   s e r v i c e s 
 
 # # #   1 2 . 4   P r o d u c t i o n   D e p l o y m e n t 
 -   N o t   e x p l i c i t l y   c o n f i g u r e d 
 -   B u i l d :   
 e x t   b u i l d   +   
 e s t   b u i l d 
 -   S t a r t :   
 e x t   s t a r t   - p   3 0 0 0   +   
 o d e   d i s t / m a i n 
 -   N o   p r o d u c t i o n   d o c k e r - c o m p o s e . y m l 
  
 - - - 
 # #   P A R T   1 3 :   E R R O R   H A N D L I N G ,   L O G G I N G   A N D   M O N I T O R I N G 
 
 # # #   1 3 . 1   A P I   E r r o r   H a n d l i n g 
 -   S t a n d a r d   H T T P   s t a t u s   c o d e s   ( 4 0 0 ,   4 0 1 ,   4 0 3 ,   4 0 4 ,   4 0 9 ,   5 0 0 ) 
 -   N e s t J S   f o r m a t :   {   m e s s a g e ,   e r r o r ,   s t a t u s C o d e   } 
 -   V a l i d a t i o n   e r r o r s :   D e t a i l e d   f i e l d   e r r o r s   f r o m   c l a s s - v a l i d a t o r 
 
 # # #   1 3 . 2   E r r o r   T y p e s 
 -   * * H t t p E x c e p t i o n * * :   S t a n d a r d   N e s t J S   e x c e p t i o n 
 -   * * F o r b i d d e n E x c e p t i o n * * :   4 0 3   ( p e r m i s s i o n   f a i l u r e s ) 
 -   * * U n a u t h o r i z e d E x c e p t i o n * * :   4 0 1   ( a u t h   f a i l u r e s ) 
 -   * * B a d R e q u e s t E x c e p t i o n * * :   4 0 0   ( v a l i d a t i o n   e r r o r s ) 
 -   * * C o n f l i c t E x c e p t i o n * * :   4 0 9   ( d u p l i c a t e   r e c o r d s ) 
 
 # # #   1 3 . 3   L o g g i n g 
 -   * * L o g   L e v e l * * :   i n f o   ( d e f a u l t ,   c o n f i g u r a b l e   v i a   L O G _ L E V E L   e n v ) 
 -   * * O u t p u t   F i l e s * * :    p i - l i v e . l o g ,    p i - e r r . l o g ,   w e b . e r r . l o g ,   w e b . o u t . l o g 
 -   * * F i l e   S i z e s * * :   a p i - e r r . l o g   ( ~ 1 . 7 M B ) ,   a p i - l i v e . l o g   ( ~ 9 5 1 K B ) 
 -   * * S t r u c t u r e d   L o g g i n g * * :   N o t   o b s e r v e d ;   f i l e - b a s e d   r o t a t i o n 
 
 # # #   1 3 . 4   A u d i t   L o g s 
 -   * * A u d i t L o g * *   P r i s m a   m o d e l   +   s e r v i c e   m e t h o d s 
 -   * * L o g g e d   A c t i o n s * * :   l o g i n / l o g o u t ,   a c c o u n t   c r e a t i o n ,   i n v i t a t i o n   a c c e p t / r e v o k e 
 -   * * Q u e r y a b l e * * :   V i a   G E T   / p l a t f o r m / a u d i t - l o g s   w i t h   f i l t e r s 
 -   * * G a p * * :   N o t   a l l   b u s i n e s s   a c t i o n s   a r e   l o g g e d 
  
 - - - 
 # #   P A R T   1 4 :   C O M P L E T E   E N D - T O - E N D   W O R K F L O W S 
 
 # # #   1 4 . 1   U s e r   L o g i n   W o r k f l o w 
 ` 
 F r o n t e n d :   C r e d e n t i a l s   �!  P O S T   / a u t h / l o g i n 
 %
 % % %  O r i g i n G u a r d :   p a s s e s   ( p u b l i c ) 
 % % %  R a t e   l i m i t i n g :   I P   c h e c k 
 % % %  A u t h S e r v i c e :   v a l i d a t e C r e d e n t i a l s   �!  P r i s m a   U s e r . f i n d U n i q u e 
 % % %  P a s s w o r d :   s c r y p t   c o m p a r i s o n 
 % % %  i s s u e S e s s i o n :   J W T   +   r e f r e s h   t o k e n 
 % % %  S e t - C o o k i e :   a c c e s s _ t o k e n   +   r e f r e s h _ t o k e n 
 %
 �%
 F r o n t e n d :   R e c e i v e   u s e r / o r g / r o l e / p e r m i s s i o n s   �!  U p d a t e   a u t h   c o n t e x t   �!  R e d i r e c t   d a s h b o a r d 
 %
 �%
 U I :   S h o w   u s e r - s p e c i f i c   c o n t e n t ,   n a v i g a t i o n   m e n u s 
 ` 
 
 # # #   1 4 . 2   C r e a t e   E m p l o y e e   W o r k f l o w 
 ` 
 F r o n t e n d :   H R   �!  P O S T   / e m p l o y e e s   �!  V a l i d a t e   D T O   �!  P r i s m a   E m p l o y e e P r o f i l e . c r e a t e 
 %
 % % %  G u a r d s :   J w t A u t h G u a r d   +   T e n a n t G u a r d   +   P e r m i s s i o n s   ( e m p l o y e e s . c r e a t e ) 
 %
 �%
 U I :   E m p l o y e e   i n   l i s t   �!  N a v i g a t e   t o   p r o f i l e 
 ` 
 
 # # #   1 4 . 3   L e a v e   A p p l i c a t i o n   W o r k f l o w 
 ` 
 F r o n t e n d :   E m p l o y e e   �!  P O S T   / l e a v e / a p p l i c a t i o n s   �!  P E N D I N G   s t a t u s 
 %
 % % %  G u a r d s :   l e a v e . r e q u e s t   p e r m i s s i o n 
 %
 �%
 H R :   G E T   / l e a v e / a p p r o v a l s / p e n d i n g   �!  A p p r o v e / r e j e c t   �!  B a l a n c e   u p d a t e d 
 %
 �%
 U I :   S t a t u s   u p d a t e d ,   e m p l o y e e   n o t i f i e d 
 ` 
  
 - - - 
 # #   P A R T   1 5 :   F I N A L   A R C H I T E C T U R E   D O C U M E N T A T I O N 
 
 # # #   1 5 . 1   E x e c u t i v e   S u m m a r y 
 H R M   i s   a   m o d u l a r   m o n o l i t h   S a a S   p l a t f o r m   w i t h   N e s t J S   b a c k e n d   ( A P I   p o r t   4 0 0 0 )   a n d   N e x t . j s   f r o n t e n d   ( p o r t   3 0 0 0 ) ,   u s i n g   P o s t g r e S Q L   v i a   P r i s m a   O R M .   M u l t i - t e n a n c y   e n f o r c e d   v i a   o r g a n i z a t i o n I d   o n   m o s t   m o d e l s . 
 
 # # #   1 5 . 2   K e y   S t r e n g t h s 
 -   s c r y p t   p a s s w o r d   h a s h i n g   ( m e m o r y - h a r d ,   s e c u r e ) 
 -   J W T   w i t h   H T T P - o n l y   c o o k i e s   ( p r o t e c t s   a g a i n s t   X S S   t o k e n   t h e f t ) 
 -   M o d u l a r   m o n o l i t h   a r c h i t e c t u r e   ( s i m p l e r   t h a n   m i c r o s e r v i c e s ) 
 -   C o m p r e h e n s i v e   p e r m i s s i o n / g u a r d   s y s t e m 
 -   F u l l   a u d i t   t r a i l   f o r   k e y   a c t i o n s 
 -   T y p e - s a f e   P r i s m a   O R M 
 
 # # #   1 5 . 3   C r i t i c a l   G a p s 
 -   * * E m a i l   i n f r a s t r u c t u r e   n o t   i m p l e m e n t e d * *   ( n o   p a s s w o r d   r e s e t ,   i n v i t a t i o n s ) 
 -   * * N o   C S R F   p r o t e c t i o n * *   f o r   c o o k i e - b a s e d   a u t h 
 -   * * N o   H T T P   s e c u r i t y   h e a d e r s * *   e x p o s e d 
 -   * * L i m i t e d   r a t e   l i m i t i n g * *   ( l o g i n   o n l y ) 
 -   * * N o   b a c k g r o u n d   j o b   q u e u e * *   ( s y n c h r o n o u s   p r o c e s s i n g ) 
 -   * * N o   R e d i s   c a c h i n g * * 
 -   * * N o   H T T P   s e c u r i t y   h e a d e r s * *   ( H S T S ,   C S P ,   X - F r a m e - O p t i o n s ) 
 
 # # #   1 5 . 4   R e c o m m e n d a t i o n s   ( P r i o r i t y   O r d e r ) 
 1 .   I m p l e m e n t   e m a i l   s e r v i c e   ( S e n d G r i d )   f o r   p a s s w o r d   r e s e t / i n v i t a t i o n s 
 2 .   A d d   C S R F   p r o t e c t i o n   ( S a m e S i t e = S t r i c t   o r   c s u r f   m i d d l e w a r e ) 
 3 .   A d d   H T T P   s e c u r i t y   h e a d e r s   ( H S T S ,   C S P ,   X - C o n t e n t - T y p e - O p t i o n s ) 
 4 .   I m p l e m e n t   g l o b a l   r a t e   l i m i t i n g 
 5 .   A d d   R e d i s   c a c h i n g   l a y e r 
 6 .   I m p l e m e n t   b a c k g r o u n d   j o b   q u e u e   ( B u l l M Q / R a b b i t M Q ) 
 7 .   A d d   p r o p e r   C I / C D   p i p e l i n e 
 8 .   I m p l e m e n t   d a t a b a s e   r e a d   r e p l i c a s 
 
 # # #   1 5 . 5   G l o s s a r y 
 -   * * M o d u l a r   M o n o l i t h * * :   S i n g l e   p r o c e s s ,   d i s c r e t e   m o d u l e s   w i t h   c l e a r   b o u n d a r i e s 
 -   * * P r i s m a   O R M * * :   T y p e - s a f e   d a t a b a s e   c l i e n t / q u e r y   b u i l d e r 
 -   * * s c r y p t * * :   M e m o r y - h a r d   p a s s w o r d   k e y   d e r i v a t i o n   f u n c t i o n 
 -   * * J W T * * :   J S O N   W e b   T o k e n   f o r   a u t h e n t i c a t i o n 
 -   * * H T T P - o n l y   C o o k i e * * :   I n a c c e s s i b l e   t o   J a v a S c r i p t 
 -   * * M u l t i - t e n a n c y * * :   S i n g l e   i n s t a n c e   s e r v e s   m u l t i p l e   i s o l a t e d   o r g a n i z a t i o n s 
 -   * * D T O * * :   D a t a   T r a n s f e r   O b j e c t   f o r   r e q u e s t / r e s p o n s e   m a p p i n g 
 -   * * G u a r d   ( N e s t J S ) * * :   C a n A c t i v a t e   i n t e r f a c e   f o r   r o u t e   p r o t e c t i o n 
 -   * * E R   D i a g r a m * * :   E n t i t y - R e l a t i o n s h i p   d i a g r a m   s h o w i n g   t a b l e   r e l a t i o n s h i p s 
  
 