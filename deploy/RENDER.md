# Deploy MOVIX on Render

This deployment serves React and the Express API from the same URL. A Python
FastEmbed service runs inside the container on localhost. The image caches its
embedding model at build time. Existing movie data stays in MongoDB Atlas.

1. Push these files to the existing MOVIX GitHub repository and confirm they are
   on the branch chosen in Render.
2. In Render, create a Web Service connected to that repository and branch.
   Select Docker and a Free instance. Leave the root directory blank. Use
   `./Dockerfile` and set the health check path to `/healthz`.
3. In the service's Environment settings, set `MONGO_URI` to your MongoDB Atlas
   connection string with the `/movix` database, and `JWT_SECRET` to a random
   value of at least 32 characters. Keep these values in Render.
4. Open the service's Connect menu, then Outbound. Add the listed CIDR ranges
   to your Atlas project's Network Access list. If the first deploy failed
   before the ranges were available, retry the deploy after Atlas applies them.
5. Check that Atlas has a Ready Vector Search index named `vector_index` on
   `movix.movies` with path `embedding`, dimension 384, and cosine similarity.
6. Open the Render URL. Check `/healthz` for `{"ready":true}`, then test Browse,
   Title Search, and AI Search.

The public deployment disables shared search history. Atlas still stores the
catalog and watchlists. A free Render service can take time to wake after idle.
