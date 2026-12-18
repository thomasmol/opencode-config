const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")

const RECENT = 8
const UNITS = [
  ["year", 31536000],
  ["month", 2592000],
  ["week", 604800],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
]
const STATUS = {
  busy: "status-info",
  "waiting-permission": "status-warning",
  "waiting-question": "status-warning",
  error: "status-danger",
}

const ROW = Object.freeze({ w: "full", px: 8, py: 6, gap: 8, align: "center", radius: 6, hover: "surface-hover", cursor: "pointer" })
const TITLE = Object.freeze({ truncate: true, grow: 1, shrink: true })
const WEAK = Object.freeze({ size: 12, color: "text-weak", noWrap: true })
const HEADING = Object.freeze({ size: 12, weight: "medium", color: "text-weak" })
const DOT = Object.freeze({ w: 6, h: 6, radius: 3 })
const AVATARS = ["orange", "yellow", "cyan", "green", "red", "pink", "blue", "purple"]

module.exports = plugin.defineWindow((ctx) => {
  const Server = ctx.GetService("Server")
  const Servers = ctx.GetService("Servers")
  const Sessions = ctx.GetService("Sessions")
  const Tabs = ctx.GetService("Tabs")
  const Layout = ctx.GetService("Layout")
  const Dialog = ctx.GetService("Dialog")
  const Composer = ctx.GetService("Composer")
  const I18n = ctx.GetService("I18n")
  const Images = ctx.GetService("Images")
  const changed = ctx.CreateSignal()
  const refresh = ctx.CreateSignal()

  Sessions.Changed.Connect(() => changed.Fire())
  Tabs.Changed.Connect(() => changed.Fire())
  Server.OnEvent("session.created", { server: "*" }).Connect(() => refresh.Fire())
  Server.OnEvent("session.deleted", { server: "*" }).Connect(() => refresh.Fire())
  const tick = () =>
    task.delay(60, () => {
      refresh.Fire()
      tick()
    })
  tick()

  const current = (server) => server ?? Servers.Current() ?? "local"
  const name = (directory) => directory.split(/[\\/]/).filter(Boolean).pop() ?? directory
  const ago = (ms) => {
    const seconds = Math.max((Date.now() - ms) / 1000, 1)
    const [unit, size] = UNITS.find(([, size]) => seconds >= size)
    return I18n.RelativeTime(-Math.floor(seconds / size), unit)
  }
  const load = (path, server) => Server.Resource(path, refresh.Version(), false, { server })
  const sessionsPath = (limit, directory) =>
    `/api/session?parentID=null&archived=false&order=desc&limit=${limit}${directory ? `&directory=${Server.EncodeUri(directory)}` : ""}`
  const sessions = (server, limit) => load(sessionsPath(limit), server)
  const projects = (server) => load("/api/project", server)

  const draftTab = () => Tabs.List().find((tab) => tab.active && tab.kind === "draft")
  const draftKey = (tab) => `${tab.server}\n${tab.directory}`
  const draftSessions = new Map()
  const pending = new Set()
  const loadDraft = (force) => {
    const tab = draftTab()
    if (!tab) return
    const key = draftKey(tab)
    if (pending.has(key) || (!force && draftSessions.has(key))) return
    pending.add(key)
    task.spawn(async () => {
      const res = await Server.RequestAsync("GET", sessionsPath(RECENT, tab.directory), undefined, { server: tab.server })
      pending.delete(key)
      if (!res.ok) return
      draftSessions.set(key, res.json.data)
      changed.Fire()
    })
  }
  Tabs.Changed.Connect(() => loadDraft(false))
  refresh.Connect(() => loadDraft(true))
  loadDraft(false)

  const label = (project) => project.name || name(project.canonical)
  const icons = new Map()
  const iconSrc = (project) => project.icon?.override || project.icon?.url
  const icon = (src) => {
    if (!icons.has(src)) icons.set(src, Images.Load(src))
    return icons.get(src)
  }
  const iconsVersion = (resource) =>
    (Array.isArray(resource.json) ? resource.json : [])
      .map(iconSrc)
      .filter(Boolean)
      .map((src) => Images.State(icon(src)).status)
      .join()
  const avatar = (project) => {
    if (!project) return ui.icon("folder", { size: 14, color: "icon-weak", w: 18 })
    const src = iconSrc(project)
    if (src) return ui.image({ image: icon(src), w: 18, h: 18, radius: 4, fit: "cover" })
    const text = label(project)
    const color = AVATARS.includes(project.icon?.color)
      ? project.icon.color
      : AVATARS[[...text].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % AVATARS.length]
    return ui.box({ w: 18, h: 18, radius: 4, fill: `avatar-${color}`, center: true }, [
      ui.text(text[0].toUpperCase(), { size: 11, weight: "medium", color: "avatar-text" }),
    ])
  }

  const sessionRows = (list, server, projectsResource, after, showProject) => {
    const byId = new Map((Array.isArray(projectsResource.json) ? projectsResource.json : []).map((project) => [project.id, project]))
    return list.map((session) =>
      ui.row(
        ROW,
        {
          key: session.id,
          onPress: () => {
            after?.()
            Tabs.Open({ server, sessionId: session.id })
          },
        },
        [
          avatar(byId.get(session.projectID)),
          ui.text(session.title, TITLE),
          ...[STATUS[Sessions.Get(session.id, server)?.status]].filter(Boolean).map((fill) => ui.box(DOT, { fill })),
          showProject ? ui.text(name(session.location.directory), WEAK) : null,
          ui.text(ago(session.time.updated), WEAK),
        ].filter(Boolean),
      ),
    )
  }

  const draft = (server, directory) => Layout.OpenDraft({ serverKey: server, directory })
  const switchDraft = (server, directory) => {
    const tab = Tabs.List().find((tab) => tab.active && tab.kind === "draft")
    if (!tab) return draft(server, directory)
    if (tab.directory === directory && tab.server === server) return
    Layout.OpenDraft({ serverKey: server, directory, prompt: Composer.Text() })
    Tabs.Close(tab.id)
  }

  const projectRows = (resource, server, pick) =>
    (Array.isArray(resource.json) ? [...resource.json] : [])
      .sort((a, b) => (b.time.active ?? b.time.updated) - (a.time.active ?? a.time.updated))
      .map((project) =>
        ui.row(
          ROW,
          {
            key: project.id,
            help: project.canonical,
            onPress: () => pick(server, project.canonical),
          },
          [
            avatar(project),
            ui.text(label(project), TITLE),
            ui.text(ago(project.time.active ?? project.time.updated), WEAK),
          ],
        ),
      )

  const addProject = (server, after) =>
    ui.iconButton({
      icon: "plus",
      size: "small",
      label: I18n.T("addProject"),
      help: I18n.T("addProject"),
      onPress: () => {
        after?.()
        Layout.OpenProject(server)
      },
    })

  const open = (id) => {
    if (Dialog.IsOpen(id)) return Dialog.Close()
    refresh.Fire()
    Dialog.Open(id)
  }

  ctx.AddDialog({
    id: "recent",
    title: I18n.T("recent"),
    size: "large",
    render: (view) => {
      const server = current()
      const resource = sessions(server, 50)
      const known = projects(server)
      return view.Memo("recent-dialog", `${resource.generation}:${known.generation}:${iconsVersion(known)}:${changed.Version()}`, () =>
        ui.col({ w: "full", h: "full" }, [
          ui.dialogHeader({ title: I18n.T("recent"), wrapTitle: false }),
          ui.col({ w: "full", grow: 1, gap: 2, px: 8, pb: 8, scrollY: true }, sessionRows(resource.json?.data ?? [], server, known, Dialog.Close, true)),
        ]),
      )
    },
  })

  ctx.AddDialog({
    id: "projects",
    title: I18n.T("projects"),
    size: "large",
    render: (view) => {
      const server = current()
      const resource = projects(server)
      return view.Memo("projects-dialog", `${resource.generation}:${iconsVersion(resource)}:${changed.Version()}`, () =>
        ui.col({ w: "full", h: "full" }, [
          ui.row({ w: "full", align: "center", pr: 48 }, [
            ui.dialogHeader({ title: I18n.T("projects"), wrapTitle: false, grow: 1 }),
            addProject(server, Dialog.Close),
          ]),
          ui.col({ w: "full", grow: 1, gap: 2, px: 8, pb: 8, scrollY: true }, projectRows(resource, server, (server, directory) => {
              Dialog.Close()
              draft(server, directory)
            })),
        ]),
      )
    },
  })

  ctx.AddCommand({
    id: "recent",
    title: I18n.T("recentSessions"),
    run: () => open("recent"),
  })

  ctx.AddCommand({
    id: "projects",
    title: I18n.T("projects"),
    run: () => open("projects"),
  })

  ctx.AddSlot({
    id: "project-recent",
    at: "new-session.composer.after",
    render: (view) => {
      const tab = draftTab()
      if (!tab) return null
      if (!draftSessions.has(draftKey(tab))) task.defer(() => loadDraft(false))
      const known = projects(tab.server)
      return view.Memo("project-recent", `${known.generation}:${iconsVersion(known)}:${changed.Version()}:${draftKey(tab)}`, () => {
        const rows = sessionRows(draftSessions.get(draftKey(tab)) ?? [], tab.server, known)
        if (!rows.length) return null
        return ui.col({ w: "full", gap: 2, pt: 16, px: 6 }, [ui.text(I18n.T("recent"), HEADING, { px: 8, pb: 4 }), ...rows])
      })
    },
  })

  ctx.AddSlot({
    id: "projects",
    at: "sidebar.section",
    render: (view, props) => {
      const server = current(props.server)
      const resource = projects(server)
      return view.Memo("projects", `${resource.generation}:${iconsVersion(resource)}:${changed.Version()}`, () =>
        ui.col({ w: "full", gap: 2, py: 8 }, [
          ui.row({ w: "full", px: 8, align: "center" }, [ui.text(I18n.T("projects"), HEADING, { grow: 1 }), addProject(server)]),
          ui.col({ w: "full", gap: 2, maxH: 280, scrollY: true }, projectRows(resource, server, switchDraft)),
        ]),
      )
    },
  })
})
