import { db } from "./sqlite.mjs";
const json = (value, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
async function initialize(db2) {
  if (await db2.prepare("SELECT id FROM projects WHERE id=1").first()) return;
  await db2.batch([
    db2.prepare("INSERT OR IGNORE INTO projects (id,name) VALUES (1,'Default project')"),
    db2.prepare("INSERT OR IGNORE INTO project_versions SELECT 1,version FROM versions ORDER BY rowid"),
    db2.prepare("INSERT OR IGNORE INTO project_plans SELECT 1,key,name FROM plans"),
    db2.prepare("INSERT OR IGNORE INTO project_checks(project_id,version,key,it,qa) SELECT 1,version,key,it,qa FROM checklist"),
    db2.prepare("INSERT OR IGNORE INTO project_tasks(id,project_id,title,version,key,done) SELECT id,1,title,version,key,done FROM tasks")
  ]);
}
async function GET(request) {
  await initialize(db);
  const project = Number(new URL(request.url).searchParams.get("project") ?? 1);
  if (!Number.isSafeInteger(project) || project < 1) return json({ error: "Invalid project." }, 400);
  const [projects, versions, plans, rows, tasks] = await db.batch([
    db.prepare("SELECT id,name FROM projects ORDER BY id"),
    db.prepare("SELECT version FROM project_versions WHERE project_id=? ORDER BY rowid DESC").bind(project),
    db.prepare("SELECT key,name FROM project_plans WHERE project_id=? ORDER BY key").bind(project),
    db.prepare("SELECT version,key,it,qa FROM project_checks WHERE project_id=? ORDER BY position IS NULL,position,key").bind(project),
    db.prepare("SELECT id,title,version,key,done FROM project_tasks WHERE project_id=? ORDER BY position IS NULL,position,done,id DESC").bind(project)
  ]);
  if (!projects.results.some((p) => p.id === project)) return json({ error: "Project not found." }, 404);
  return json({ project, projects: projects.results, versions: versions.results.map((r) => r.version), plans: plans.results, rows: rows.results, tasks: tasks.results });
}
async function POST(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "Expected JSON." }, 415);
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Invalid request." }, 400);
    const b = body;
    const clean = (x) => typeof x === "string" ? x.trim() : "";
    const version = clean(b.version), key = clean(b.key).toUpperCase(), name = clean(b.name);
    const bad = (error) => json({ error }, 400);
    await initialize(db);
    if (b.action === "project") {
      if (!name || name.length > 100) return bad("Enter a project name of up to 100 characters.");
      const result = await db.prepare("INSERT INTO projects(name) VALUES (?) ON CONFLICT(name) DO NOTHING RETURNING id").bind(name).first();
      return result ? json({ project: result.id }) : json({ error: "A project with that name already exists." }, 409);
    }
    const project = b.project ?? 1;
    if (typeof project !== "number" || !Number.isSafeInteger(project) || !await db.prepare("SELECT id FROM projects WHERE id=?").bind(project).first()) return bad("Choose an existing project.");
    if (b.action === "reorder") {
      const plans = b.list === "plans";
      if (!plans && b.list !== "tasks") return bad("Unknown list.");
      const ids = b.ids, previous = b.previous;
      if (!Array.isArray(ids) || !Array.isArray(previous) || !ids.length || ids.length !== previous.length || new Set(ids).size !== ids.length || !ids.every((id2) => plans ? typeof id2 === "string" : Number.isSafeInteger(id2))) return bad("Invalid list order.");
      const requested = new Set(ids);
      if (new Set(previous).size !== ids.length || !previous.every((id2) => requested.has(id2))) return bad("Invalid previous order.");
      const table = plans ? "project_checks" : "project_tasks", id = plans ? "key" : "id";
      const scope = plans ? "project_id=? AND version=?" : "project_id=?";
      const bindings = plans ? [project, version] : [project];
      const order = plans ? "position IS NULL,position,key" : "position IS NULL,position,done,id DESC";
      const result = await db.prepare(`WITH current_order AS MATERIALIZED (
    SELECT json_group_array(item) AS ids FROM (
      SELECT ${id} AS item FROM ${table} WHERE ${scope} ORDER BY ${order}
    )
  ), ranks AS MATERIALIZED (SELECT value AS item,key AS rank FROM json_each(?))
  UPDATE ${table} SET position=(SELECT rank FROM ranks WHERE item=${table}.${id})
  WHERE ${scope} AND (SELECT ids FROM current_order)=?`).bind(...bindings, JSON.stringify(ids), ...bindings, JSON.stringify(previous)).run();
      if (!result.meta.changes) return json({ error: "This list changed. Refresh and move the item again." }, 409);
    } else if (b.action === "version") {
      if (!/^\d+\.\d+\.\d+$/.test(version) || version.length > 40) return bad("Use a version such as 0.7.0.");
      const statements = [db.prepare("INSERT INTO project_versions(project_id,version) VALUES (?,?)").bind(project, version)];
      if (typeof b.source === "string" && b.source) {
        if (!await db.prepare("SELECT version FROM project_versions WHERE project_id=? AND version=?").bind(project, b.source).first()) return bad("Choose an existing version.");
        statements.push(db.prepare("INSERT INTO project_checks(project_id,version,key,position) SELECT project_id,?,key,position FROM project_checks WHERE project_id=? AND version=?").bind(version, project, b.source));
      }
      await db.batch(statements);
    } else if (b.action === "plan") {
      if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(key) || key.length > 50 || !name || name.length > 150) return bad("Enter a plan key such as KEY-104 and a name.");
      const existing = await db.prepare("SELECT name FROM project_plans WHERE project_id=? AND key=?").bind(project, key).first();
      if (existing && existing.name !== name) return bad("This key already has a different name. Select the existing plan or use another key.");
      await db.batch([db.prepare("INSERT OR IGNORE INTO project_plans(project_id,key,name) VALUES (?,?,?)").bind(project, key, name), db.prepare("INSERT INTO project_checks(project_id,version,key) VALUES (?,?,?)").bind(project, version, key)]);
    } else if (b.action === "check") {
      if (b.environment !== "it" && b.environment !== "qa" || typeof b.done !== "boolean") return bad("Invalid check.");
      const result = await db.prepare("UPDATE project_checks SET " + (b.environment === "it" ? "it" : "qa") + "=? WHERE project_id=? AND version=? AND key=?").bind(+b.done, project, version, key).run();
      if (!result.meta.changes) return bad("This plan is missing from this version.");
    } else if (b.action === "task") {
      const title = clean(b.title);
      if (!title || title.length > 300 || key && !version) return bad("Enter a task and choose a version for any linked plan.");
      await db.prepare("INSERT INTO project_tasks(project_id,title,version,key) VALUES (?,?,?,?)").bind(project, title, version || null, key || null).run();
    } else if (b.action === "taskCheck") {
      if (typeof b.done !== "boolean" || (typeof b.id !== "number" || !Number.isSafeInteger(b.id))) return bad("Invalid task.");
      const result = await db.prepare("UPDATE project_tasks SET done=? WHERE project_id=? AND id=?").bind(+b.done, project, b.id).run();
      if (!result.meta.changes) return bad("Task could not be found.");
    } else return bad("Unknown action.");
    return json({ ok: true });
  } catch (e) {
    const msg = String(e);
    if (msg.includes("UNIQUE")) return json({ error: "This version or plan is already on the list." }, 409);
    if (msg.includes("FOREIGN KEY")) return json({ error: "The selected version or plan does not exist." }, 400);
    return json({ error: "Could not save this change. Please try again." }, 500);
  }
}
export {
  GET,
  POST
};
