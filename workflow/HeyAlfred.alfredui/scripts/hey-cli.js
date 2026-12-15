// Finds and runs HEY's command-line tool, `hey`. Shared by menu, load-box and
// triage, which load this file with eval; it evaluates to one object:
//   check()     throws a Problem if there is no usable `hey`
//   json(args)  runs `hey <args>` (which must include --json), returns the reply
//   run(args)   runs `hey <args>` for its effect
//   explain(e)  turns any error into a Problem
//   hints       the line of keys shown at the bottom of the window
// A Problem has a short title, a detail line saying what to do, and sometimes
// a help link. Nothing here logs: replies can hold subjects and senders.

(function () {
  ObjC.import("Foundation")
  ObjC.import("unistd")

  // The oldest version this workflow has been tested with.
  const MINIMUM = [1, 8, 1]
  const INSTALL_HELP = "https://github.com/basecamp/hey-cli#readme"

  const env = name => {
    const value = $.NSProcessInfo.processInfo.environment.objectForKey(name)
    return value.isNil() ? "" : ObjC.unwrap(value)
  }
  const home = ObjC.unwrap($.NSHomeDirectory())

  // Alfred doesn't see the PATH set up in Terminal, so look where HEY's
  // installer, Homebrew, mise, Nix, Go and "make install" put the command.
  // HEY_ALFRED_DIRS replaces this list in the tests.
  const testDirs = env("HEY_ALFRED_DIRS")
  const DIRS = testDirs ? testDirs.split(":") : [
    `${home}/.local/bin`,
    `${home}/bin`,
    "/opt/homebrew/bin",
    "/usr/local/bin",
    `${home}/.local/share/mise/shims`,
    `${home}/.nix-profile/bin`,
    `/etc/profiles/per-user/${ObjC.unwrap($.NSUserName())}/bin`,
    "/run/current-system/sw/bin",
    `${home}/go/bin`,
  ]

  class Problem extends Error {
    constructor(title, detail, help) {
      super(title)
      this.title = title
      this.detail = detail
      this.help = help || ""
    }
  }

  const text = data => ObjC.unwrap($.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding)) || ""
  const isCommand = path => $.NSFileManager.defaultManager.isExecutableFileAtPath(path)

  // Runs a program directly (no shell), so nothing typed is ever interpreted.
  function launch(path, args) {
    const task = $.NSTask.alloc.init
    const out = $.NSPipe.pipe
    const err = $.NSPipe.pipe
    task.executableURL = $.NSURL.fileURLWithPath(path)
    task.arguments = args
    task.standardInput = $.NSFileHandle.fileHandleWithNullDevice
    task.standardOutput = out
    task.standardError = err
    if (!task.launchAndReturnError(null)) return { status: -1, out: "", err: "" }
    const outText = text(out.fileHandleForReading.readDataToEndOfFile)
    const errText = text(err.fileHandleForReading.readDataToEndOfFile)
    // Its output has ended, so it is all but gone. waitUntilExit would add ~65 ms.
    while (task.running) $.usleep(1000)
    return { status: task.terminationStatus, out: outText, err: errText }
  }

  // Last resort for unusual setups: ask the user's own shell. It loads their
  // shell settings, which can be slow, so it gets five seconds.
  function askShell() {
    if (testDirs) return ""
    const task = $.NSTask.alloc.init
    const out = $.NSPipe.pipe
    task.executableURL = $.NSURL.fileURLWithPath(env("SHELL") || "/bin/zsh")
    task.arguments = ["-l", "-i", "-c", "command -v hey; echo"]
    task.standardInput = $.NSFileHandle.fileHandleWithNullDevice
    task.standardOutput = out
    task.standardError = $.NSFileHandle.fileHandleWithNullDevice
    if (!task.launchAndReturnError(null)) return ""
    for (let waited = 0; task.running && waited < 5; waited += 0.05) delay(0.05)
    if (task.running) { task.terminate; return "" }
    const lines = text(out.fileHandleForReading.availableData).split("\n").map(l => l.trim())
    return lines.reverse().find(l => l.startsWith("/")) || ""
  }

  // HEY's command answers "hey version 1.8.1". Other tools are also called
  // hey (Homebrew's plain `hey` is a web load tester), and they don't.
  function versionOf(path) {
    const match = launch(path, ["--version"]).out.match(/^hey version v?(\d+)\.(\d+)\.(\d+)/)
    return match && match.slice(1, 4).map(Number)
  }

  function isOld(version) {
    for (let i = 0; i < 3; i++) if (version[i] !== MINIMUM[i]) return version[i] < MINIMUM[i]
    return false
  }

  let found = ""
  function command() {
    if (found) return found
    let old = null, other = false
    const tryPath = path => {
      if (!path || !isCommand(path)) return false
      const version = versionOf(path)
      if (!version) other = true
      else if (isOld(version)) old = old || version
      else found = path
      return found !== ""
    }
    if (DIRS.some(dir => tryPath(`${dir}/hey`)) || tryPath(askShell())) return found

    if (old) {
      throw new Problem(`Your hey command is too old (${old.join(".")})`,
        `Needs ${MINIMUM.join(".")} or newer. In Terminal, run: hey upgrade`)
    }
    if (other) {
      throw new Problem("Found a different tool named hey",
        "This needs HEY's own command-line tool: github.com/basecamp/hey-cli", INSTALL_HELP)
    }
    throw new Problem("Can't find the hey command",
      "Install HEY's command-line tool: github.com/basecamp/hey-cli", INSTALL_HELP)
  }

  // A failed `hey` explains itself in JSON on stderr: {error, code, hint}.
  function problemFrom(result) {
    let reply = {}
    try { reply = JSON.parse(result.err || result.out) } catch (e) { /* not JSON */ }
    if (reply.code === "auth" || result.status === 3) {
      return new Problem("You're signed out of HEY", "In Terminal, run: hey auth login")
    }
    if (reply.code === "network" || result.status === 6 || /transport failure/.test(reply.error || "")) {
      return new Problem("Can't reach HEY", "Check your internet connection and try again")
    }
    return new Problem("HEY couldn't do that", String(reply.error || `hey stopped with code ${result.status}`).split("\n")[0])
  }

  function run(args) {
    const result = launch(command(), args)
    if (result.status !== 0) throw problemFrom(result)
    return result.out
  }

  function json(args) {
    const out = run(args)
    try { return JSON.parse(out) } catch (e) {
      throw new Problem("HEY sent a reply this workflow can't read", "In Terminal, run: hey doctor")
    }
  }

  // Any error as a Problem, so callers always have a title and a detail.
  const explain = e => e.title ? e : new Problem("Something went wrong", String(e.message || e))

  // The line of keys at the bottom of the window. A problem replaces it until
  // the next action works.
  const hints = "↑↓ move  ←→ box  ↩/R open  E seen  L reply later  A set aside  Z bubble up"

  return { hints, check: () => { command() }, json, run, explain }
})()
