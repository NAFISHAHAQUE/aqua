# AquaGuard v2 (software-only capstone)
1. npm install
2. npm run all        (starts API on :5000 and website on :5173)
Open http://localhost:5173
Demo logins: admin@aquaguard.test/admin123, lab@aquaguard.test/lab123, field@aquaguard.test/field123, citizen@aquaguard.test/citizen123
Storage: data.json by default. For MongoDB set MONGO_URI before `npm run server`.

Workspace features include dashboards, risk maps, alerts, PDF/CSV reports, reading entry and lab verification, complaint tracking, and filter tracking. Test reminders can be scheduled by field workers, lab technicians, and administrators; all signed-in roles can view them. Browser alerts for newly verified out-of-limit readings require permission and only check while the Alerts page is open.

Complaint photos are resized in the browser and stored with the complaint. GPS coordinates are optional; without them, the selected site's approximate map pin is used. The nearby-location finder uses browser location only to calculate distances in the page. Verification notes and history are visible to lab technicians and administrators.

## Deploy on Render

This repository includes a Render Blueprint (`render.yaml`) for a single Node web service that builds the Vite frontend and serves it alongside the API.

1. Push the project to a GitHub repository and create a MongoDB database (for example, on MongoDB Atlas). Configure Atlas network access to allow Render to connect.
2. In Render, choose **New + → Blueprint**, connect the repository, and apply the Blueprint.
3. Enter the MongoDB connection string, an admin email, and a unique admin password of at least 12 characters when prompted. Keep these values private; Render generates the JWT and device secrets.
4. Wait for the service to finish deploying, then open its `onrender.com` URL. The first deployment seeds sample monitoring data and creates the configured administrator account.

Production mode requires MongoDB and all configured secrets; it does not load the local `data.json` file or create the public demo accounts. The free web service may spin down after inactivity, and the sample dataset is illustrative rather than live water monitoring.
