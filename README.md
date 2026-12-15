# MOVIX

MOVIX is a movie discovery app built by Abu Hanif. Browse the catalog by genre, search for a specific title, or describe what you want to watch in plain English.

> **Try AI Search:** Mind-bending sci-fi movies with an emotional story.

## Features

- **Title Search** finds movies by name.
- **AI Search** ranks movies by how closely their stored embeddings match a natural-language query.
- **Browse Movies** filters by genre on the server before pagination, so the results and page count reflect the same filter.
- **Movie details and Similar Movies** let you explore individual titles and find related films using their stored vectors.
- **Accounts, preferences, and watchlists** use JWT bearer authentication for protected routes.

## Architecture

```mermaid
flowchart TD
    UI["React and Vite"] -->|REST API| API["Node.js and Express"]
    API -->|Catalog, accounts, watchlists| DB["MongoDB Atlas"]
    API -->|Query text| Model["Python and FastEmbed"]
    Model -->|384-dimensional query vector| API
    API -->|Vector query| DB
```

The embedding service runs `BAAI/bge-small-en-v1.5` on the CPU. It returns a query vector to Express, which sends it to MongoDB Atlas Vector Search. The bundled TMDB catalog already includes movie embeddings. Similar Movies uses a selected movie's stored vector in the same index.

| Folder | What it contains |
| --- | --- |
| `client/` | React frontend, search and browse pages, and API clients |
| `server/` | Express routes, Mongoose models, JWT authentication, and search services |
| `data-pipeline/` | Movie import and processing scripts, bundled data, and the local embedding service |
| `deploy/` | Container startup script and Render setup guide |

## Run locally on Windows

**Prerequisites:** Git, Node.js 22.12 or later, Python 3.13, and a MongoDB Atlas cluster. The commands below use Command Prompt.

### 1. Clone the repository

```cmd
git clone https://github.com/Hanif-089/MOVIX.git
cd MOVIX
```

### 2. Configure the frontend and backend

Create `client/.env`:

```dotenv
VITE_BACKEND_URL=http://localhost:5000/api
```

Create `server/.env`:

```dotenv
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb+srv://DB_USER:DB_PASSWORD@YOUR_CLUSTER.mongodb.net/movix?retryWrites=true&w=majority
JWT_SECRET=REPLACE_WITH_A_RANDOM_SECRET
EMBEDDING_PROVIDER=local
```

Replace the example connection string with your Atlas URI. Use the `movix` database in the URI and allow your current IP address in Atlas Network Access. Generate the JWT secret with the command below and paste its output into `server/.env`.

```cmd
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Local embeddings use the model configured in `data-pipeline/local_embedding_server.py`. To use hosted Hugging Face inference instead, remove `EMBEDDING_PROVIDER=local` and set `HF_TOKEN` and `HF_EMBEDDING_MODEL` in the backend environment. Avatar uploads require `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.

### 3. Set up Python and seed the catalog

From the repository root:

```cmd
cd data-pipeline
py -3.13 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m pip install fastembed==0.10.0
```

Check the `movix.movies` collection in Atlas. If it is empty, import the bundled TMDB catalog once from the same terminal:

```cmd
.venv\Scripts\python.exe -c "from dotenv import load_dotenv; load_dotenv('../server/.env', override=True); import scripts.tmdb.import_movies"
```

The bundled TMDB CSV contains **4,690 movies**. Skip the import if those movies are already in your collection.

### 4. Create the Atlas Vector Search index

In Atlas, go to **Search & Vector Search** for your cluster. Create a **Vector Search** index using **Bring your own embeddings** and the **JSON Editor**. Use the `movix` database, the `movies` collection, and the index name **`vector_index`**.

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    }
  ]
}
```

Wait until the index is **Ready** before testing AI Search or Similar Movies.

### 5. Start the app

Keep all three terminals open. Run each block from the repository root unless you are already in the requested folder.

**Terminal 1 · Python embedding service**

```cmd
cd data-pipeline
.venv\Scripts\python.exe local_embedding_server.py
```

On the first run, the service downloads the model. Wait for the service to report that it is ready on `127.0.0.1:8001`.

**Terminal 2 · Express API**

```cmd
cd server
npm.cmd ci
npm.cmd start
```

**Terminal 3 · React frontend**

```cmd
cd client
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open [MOVIX on localhost](http://localhost:5173). Try **Browse → Action → Next**, switch to **All**, then search for **Pirates** in Title Search. In AI Search, try **“Mind-bending sci-fi movies.”**

## API quick reference

| Method and path | Purpose |
| --- | --- |
| `GET /api/movies?genre=Action&page=1&limit=20` | Browse Action movies and get the filtered page count |
| `GET /api/movies/search?q=Pirates` | Search by movie title |
| `GET /api/movies/:movieId` | View movie details |
| `GET /api/movies/similar?id=MOVIE_ID` | Find similar movies from a stored movie vector |
| `POST /api/ai/search` | Search by meaning with JSON such as `{"query":"Mind-bending sci-fi movies"}` |
| `GET /api/watchlist` | Read the current user's watchlist with a bearer token |

## Deploy on Render

The Docker deployment serves the React app and Express API on one URL. The Python embedding service runs inside the container, with the model cached during the image build.

1. Push the deployment files to the branch you will deploy.
2. In Render, create a **Docker Web Service** from this repository. Leave the root directory blank, use `./Dockerfile`, and set the health check path to `/healthz`.
3. Set **`MONGO_URI`** and **`JWT_SECRET`** in Render's environment settings. Keep the `/movix` database name in the Atlas URI. The Dockerfile sets the local embedding provider and builds the frontend against the same-origin `/api`.
4. In Render, open **Connect → Outbound** and add the service's listed CIDR ranges in **Atlas → Network Access**. If the initial deployment failed while database access was pending, redeploy after Atlas applies the entries.
5. Open the service's `/healthz` URL and look for `{"ready":true}`. Then test Browse, Title Search, and AI Search from the public URL.

The hosted configuration disables shared search history. The catalog, account data, and watchlists are stored in Atlas. See [Render setup notes](deploy/RENDER.md).

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Browse Movies is empty | Open [the local catalog API](http://localhost:5000/api/movies?limit=1). If `totalMovies` is zero, check the Atlas database name and seed the catalog. |
| AI Search fails | Check that the Python embedding service is running on port 8001 and that `EMBEDDING_PROVIDER=local` is set. Restart Express after changing `.env`. |
| AI Search or Similar Movies returns no results | Check that the Atlas index is **Ready**, named exactly `vector_index`, and configured for the `embedding` field on `movix.movies`. |
| Title Search works locally but hosted API requests fail | Check `/healthz` and the Render logs. Verify Render's outbound IP ranges are allowed in Atlas. |
| Protected routes return 401 after changing the JWT secret | Sign in again to obtain a token signed with the new secret. |

## Author

**Abu Hanif** · B.Tech Computer Science and Engineering, NIT Silchar  
[GitHub](https://github.com/Hanif-089)

