# n8n-nodes-ingrid

[Ingrid](https://www.ingrid.team) for [n8n](https://n8n.io): the team's home for small and mid-sized companies.

- **Ingrid Trigger**: starts a workflow when something happens in Ingrid (a task in a project is created, done or late; an arrival or a departure is started; someone is invited or removed; a goal is reached; news or an event for the whole company; a Pulse is closed). n8n subscribes and unsubscribes by itself.
- **Ingrid**: create a task for someone in the team, post news in Flow (always marked “by an automation”), search people, tasks of a project or a journey, and projects.

Ingrid never sends the text of a message, a note, a Pulse answer, an absence or HR data.

## Install

In n8n: **Settings › Community nodes › Install**, then `n8n-nodes-ingrid`.

## Credentials

In Ingrid, an Owner or an Admin creates a key: **Sync › Your automations › Create a key**, and ticks what it can do (be notified, create tasks, post in Flow, search). The key is shown once. Paste it in the **Ingrid API** credentials of n8n. Plans: Team and Enterprise.

## Details

- API: `https://app.ingrid.team/v1` (OpenAPI description at that address). 60 calls per minute per key.
- Deliveries are signed: `X-Ingrid-Signature: sha256=<HMAC of the body>`; the trigger checks it.
- Every action of a key goes into the company's log, with the key's name.

---

# En français

Ingrid dans n8n. **Ingrid Trigger** démarre un scénario quand quelque chose se passe dans Ingrid ; **Ingrid** crée une tâche, publie une nouvelle dans Flow (toujours marquée « par une automatisation ») ou cherche une personne, une tâche, un projet. La clé se crée dans Ingrid : Sync › Vos automatisations › Créer une clé (offres Équipe et Entreprise).

MIT · MMNL Group · hello@ingrid.team
