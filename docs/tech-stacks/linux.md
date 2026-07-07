# Linux — Zero to Hero

## What It Is & Why Use It

**Linux** is an open-source, Unix-like operating system kernel that powers the vast majority of servers, containers, cloud instances, and embedded devices. As a fullstack/backend engineer, you'll deploy, debug, and operate applications on Linux constantly.

### Why it matters
- **Servers run Linux** — your app, databases, containers, and CI runners live here.
- **Containers ARE Linux** — Docker/K8s use Linux kernel features (namespaces, cgroups).
- **Automation** — shell scripting glues together deployment, ops, and data tasks.
- **Debugging** — logs, processes, networking, and performance all require Linux fluency.

### Where it fits in a fullstack app
Every layer touches Linux: the OS hosting your API, the container base image, the CI environment, and production servers. Comfort with the shell, permissions, processes, and networking is essential for deploying and troubleshooting.

---

## Quick Start

### macOS (Linux-like environment)
macOS is Unix-based; most commands work. For a real Linux environment:
```bash
brew install --cask docker      # run Linux containers
docker run -it --rm ubuntu:22.04 bash   # a Linux shell
brew install coreutils gnu-sed  # GNU versions of tools
```

### Linux
Already Linux. Identify your distro and update:
```bash
cat /etc/os-release             # distro info
uname -a                        # kernel + arch

# Debian/Ubuntu
sudo apt-get update && sudo apt-get upgrade -y
# Fedora/RHEL
sudo dnf upgrade -y
```

---

## The Filesystem

Linux uses a single rooted tree (`/`), not drive letters.

| Path | Purpose |
| --- | --- |
| `/` | Root of the filesystem |
| `/home` | User home directories (`/home/alice`) |
| `/root` | root user's home |
| `/etc` | System configuration files |
| `/var` | Variable data — logs (`/var/log`), spool, caches |
| `/tmp` | Temporary files (cleared on reboot) |
| `/usr` | User programs, libraries (`/usr/bin`, `/usr/local`) |
| `/bin`, `/sbin` | Essential binaries (system) |
| `/opt` | Optional/third-party software |
| `/proc`, `/sys` | Virtual filesystems exposing kernel/process info |
| `/dev` | Device files |
| `/mnt`, `/media` | Mount points for external filesystems |

### Navigation & files
```bash
pwd                     # print working directory
ls -lah                 # list: long, all, human sizes
cd /path                # change dir; cd - goes back; cd ~ home
tree -L 2               # directory tree
find /var/log -name "*.log" -mtime -1   # files modified in last day
find . -type f -size +100M              # large files
locate nginx.conf       # fast filename search (needs updatedb)
du -sh *                # sizes of items in current dir
df -h                   # disk space per filesystem
stat file.txt           # detailed file metadata

cp -r src dst           # copy recursively
mv old new              # move/rename
rm -rf dir              # remove recursively (careful!)
mkdir -p a/b/c          # create nested dirs
ln -s /target linkname  # symbolic link
touch file              # create/update timestamp
```

### Viewing & editing
```bash
cat file                # print whole file
less file               # paginate (q to quit, / to search)
head -n 20 file         # first 20 lines
tail -n 50 file         # last 50 lines
tail -f /var/log/app.log  # follow appended lines (live logs)
nano file / vim file    # editors
wc -l file              # count lines
```

---

## Permissions & Ownership

Every file has an owner, a group, and permission bits for **user/group/other**.

```
-rwxr-xr--  1 alice devs  4096 Jan 10 12:00 script.sh
│└┬┘└┬┘└┬┘    │     │
│ u   g  o    owner group
type
```
- `r`=4 (read), `w`=2 (write), `x`=1 (execute).
- `rwxr-xr--` = 754 (owner rwx=7, group r-x=5, other r--=4).

```bash
chmod 755 script.sh         # rwxr-xr-x
chmod +x script.sh          # add execute for all
chmod u+w,g-w file          # symbolic
chmod -R 644 dir/           # recursive
chown alice:devs file       # change owner:group
chown -R www-data:www-data /var/www
umask                       # default permission mask

# Special bits
chmod u+s binary            # setuid (run as owner)
chmod +t /shared            # sticky bit (only owner can delete their files)
```

### sudo & users
```bash
sudo command                # run as root
sudo -i                     # root shell
su - alice                  # switch user
whoami / id                 # current user + groups
useradd -m -s /bin/bash bob # add user with home + shell
passwd bob                  # set password
usermod -aG docker bob      # add to group
groups bob                  # user's groups
```

---

## Processes

```bash
ps aux                      # all processes (BSD style)
ps -ef                      # all processes (System V style)
ps aux | grep nginx         # find a process
top                         # live process monitor
htop                        # nicer interactive monitor
pgrep -f "python app.py"    # PID by name/pattern
pstree                      # process tree

kill <pid>                  # send SIGTERM (graceful)
kill -9 <pid>               # SIGKILL (force)
kill -HUP <pid>             # SIGHUP (often "reload config")
pkill -f "gunicorn"         # kill by name
killall nginx

# Jobs & backgrounding
command &                   # run in background
jobs                        # list background jobs
fg %1 / bg %1               # foreground/background a job
nohup long_task &           # survive terminal close
Ctrl+Z                      # suspend current process
Ctrl+C                      # interrupt (SIGINT)
```

### Signals (common)
| Signal | Number | Meaning |
| --- | --- | --- |
| SIGHUP | 1 | Hangup / reload |
| SIGINT | 2 | Interrupt (Ctrl+C) |
| SIGKILL | 9 | Force kill (uncatchable) |
| SIGTERM | 15 | Graceful termination (default) |
| SIGSTOP/SIGCONT | 19/18 | Pause/resume |

---

## Networking

```bash
ip addr                     # network interfaces + IPs (modern)
ip route                    # routing table
ping example.com            # connectivity test
curl -I https://example.com # HTTP headers
curl -v http://localhost:8000/health
wget https://example.com/file
dig example.com / nslookup example.com   # DNS lookup

# Ports & connections
ss -tulpn                   # listening sockets (modern; replaces netstat)
ss -tan                     # all TCP connections
netstat -tulpn              # (legacy)
lsof -i :8080               # what's using port 8080

# Firewall
sudo ufw status / allow 80 / enable       # Ubuntu firewall
sudo iptables -L                          # raw firewall rules

# Transfer / remote
ssh user@host               # remote shell
ssh -i key.pem user@host    # with key
scp file user@host:/path    # copy over SSH
rsync -avz src/ user@host:/dst/   # efficient sync
```

---

## I/O Redirection & Pipes

```bash
command > file              # stdout to file (overwrite)
command >> file             # stdout append
command 2> errors.log       # stderr to file
command > out.log 2>&1      # both stdout+stderr to file
command &> all.log          # both (bash shorthand)
command < input.txt         # stdin from file
cmd1 | cmd2                 # pipe stdout of cmd1 into cmd2
cmd | tee file              # print AND save
```

### Text processing (the power tools)
```bash
grep "ERROR" app.log                  # search lines
grep -rn "TODO" src/                  # recursive, line numbers
grep -i -v "debug" log                # case-insensitive, invert
awk '{print $1, $4}' access.log       # print columns
awk -F: '{print $1}' /etc/passwd      # custom delimiter
sed 's/foo/bar/g' file                # substitute
sed -n '10,20p' file                  # print lines 10-20
sort file | uniq -c | sort -rn        # frequency count
cut -d, -f1,3 data.csv                # extract CSV columns
tr 'a-z' 'A-Z' < file                 # translate chars
xargs                                 # build commands from stdin
jq '.items[].name' data.json          # JSON processing

# Real-world: top 10 IPs in access log
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10
```

---

## Shell Scripting (Bash)

```bash
#!/usr/bin/env bash
set -euo pipefail       # exit on error, unset var, pipe failure — ALWAYS use this
IFS=$'\n\t'

# Variables
NAME="world"
echo "Hello, $NAME"
readonly MAX=100
count=$((1 + 2))        # arithmetic

# Command substitution
today=$(date +%Y-%m-%d)
files=$(ls *.txt)

# Arguments
echo "Script: $0, first arg: $1, all: $@, count: $#"

# Conditionals
if [[ -f "$1" ]]; then
  echo "File exists"
elif [[ -d "$1" ]]; then
  echo "Directory"
else
  echo "Not found"
fi

# Numeric & string tests
[[ $count -gt 0 ]] && echo "positive"
[[ "$NAME" == "world" ]] && echo "match"
[[ -z "$var" ]]         # empty?    -n = non-empty

# Loops
for f in *.log; do
  echo "Processing $f"
done

for i in {1..5}; do echo "$i"; done

while read -r line; do
  echo "Line: $line"
done < input.txt

# Functions
greet() {
  local name="$1"
  echo "Hi, $name"
  return 0
}
greet "Alice"

# Case
case "$1" in
  start) echo "starting" ;;
  stop)  echo "stopping" ;;
  *)     echo "usage: $0 {start|stop}"; exit 1 ;;
esac

# Error handling
command || { echo "failed" >&2; exit 1; }
trap 'echo "cleanup"; rm -f /tmp/lock' EXIT
```

Run it:
```bash
chmod +x script.sh
./script.sh arg1
bash script.sh arg1
shellcheck script.sh        # lint your scripts!
```

---

## systemd (Service Management)

Modern Linux init system managing services (units).

```bash
systemctl status nginx          # service status
sudo systemctl start nginx      # start
sudo systemctl stop nginx       # stop
sudo systemctl restart nginx    # restart
sudo systemctl reload nginx     # reload config (no downtime)
sudo systemctl enable nginx     # start on boot
sudo systemctl disable nginx
systemctl list-units --type=service --state=running
systemctl is-active nginx

# Logs (journald)
journalctl -u nginx             # logs for a unit
journalctl -u nginx -f          # follow
journalctl -u nginx --since "1 hour ago"
journalctl -p err -b            # errors since last boot
```

### Writing a service unit
```ini
# /etc/systemd/system/myapp.service
[Unit]
Description=My App
After=network.target

[Service]
User=appuser
WorkingDirectory=/opt/myapp
ExecStart=/opt/myapp/venv/bin/gunicorn -b 0.0.0.0:8000 app:app
Restart=always
RestartSec=3
Environment=ENV=production

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now myapp
```

### Scheduling
```bash
crontab -e                    # edit user cron
# ┌ min ┌ hour ┌ day ┌ month ┌ weekday   command
# 0 2 * * *  /opt/backup.sh   → daily at 02:00
crontab -l                    # list
# systemd timers are the modern alternative
```

---

## Performance & Monitoring

```bash
top / htop                  # CPU/mem per process
free -h                     # memory usage
vmstat 1                    # virtual memory stats every 1s
iostat -x 1                 # disk I/O
uptime                      # load averages (1/5/15 min)
sar                         # historical system activity
df -h / du -sh *            # disk usage
iotop                       # per-process disk I/O
dstat                       # combined resource view

# Diagnose a slow server (quick triage)
uptime            # load avg — is it high vs #CPUs?
free -h           # memory pressure / swapping?
df -h             # disk full?
top               # which process eats CPU/mem?
ss -s             # socket summary
journalctl -p err -b   # recent errors
dmesg | tail      # kernel messages (OOM killer?)
```

### Understanding load average
Load average shows the number of processes runnable/uninterruptible. Compare to CPU count: load of 4.0 on a 4-core machine ≈ fully utilized; higher means contention.

---

## Environment & Package Management

```bash
echo $PATH                  # executable search path
export VAR=value            # set env var for session + children
env / printenv              # list env vars
which python3               # locate a command
type ls                     # what kind of command
alias ll='ls -lah'          # shortcut
source ~/.bashrc            # reload shell config

# Packages
sudo apt install pkg        # Debian/Ubuntu
sudo apt remove pkg
apt search keyword
sudo dnf install pkg        # Fedora/RHEL
sudo snap install pkg
```

---

## Best Practices

1. **Always `set -euo pipefail`** in scripts for safety.
2. **Quote variables** (`"$var"`) to avoid word-splitting/glob bugs.
3. **Use `shellcheck`** to lint scripts.
4. **Prefer `ss`/`ip` over legacy `netstat`/`ifconfig`.**
5. **Least privilege** — avoid running as root; use `sudo` narrowly, run services as dedicated users.
6. **Manage services with systemd** (auto-restart, logging) rather than nohup hacks.
7. **Centralize logs** and use `journalctl`/log rotation (`logrotate`).
8. **Use SSH keys**, disable password auth on servers.
9. **Test destructive commands** (`rm -rf`) carefully; use trailing slashes and absolute paths deliberately.
10. **Know your triage sequence** — uptime → free → df → top → logs.

---

## Common Pitfalls

- **Unquoted variables** with spaces break commands and globbing.
- **`rm -rf` with a variable** that's empty → `rm -rf /`. Always guard.
- **Ignoring exit codes** — check `$?` or use `set -e`.
- **Permission denied** — forgetting `chmod +x` or wrong ownership.
- **Filling up `/`** — logs in `/var/log` growing unbounded; set up rotation.
- **Editing files owned by root** without `sudo`.
- **Confusing SIGTERM vs SIGKILL** — `-9` gives no cleanup chance.
- **Cron env differs from shell** — cron has minimal PATH; use absolute paths.
- **CRLF line endings** in scripts from Windows break shebangs.

---

## Cheat Sheet

```bash
# Files            # Permissions        # Processes
ls -lah            chmod 755 f          ps aux | grep x
cd / pwd           chown u:g f          top / htop
find . -name x     umask                kill -9 <pid>
cp -r / mv / rm    sudo / su            pgrep / pkill

# Text             # Network            # System
grep -rn x .       ip addr / route      systemctl status x
awk '{print $1}'   ss -tulpn            journalctl -u x -f
sed 's/a/b/g'      curl -I url          free -h / df -h
sort | uniq -c     ssh / scp / rsync    uname -a / uptime
cut / tr / jq      dig / ping           crontab -e

# Redirection      # Archives           # Search
cmd > f 2>&1       tar czf a.tgz dir/   find / -name
cmd | tee f        tar xzf a.tgz        grep -r
cmd1 | cmd2        zip -r a.zip dir/    locate / which
```

---

## Interview Questions

**1. Explain the Linux permission model.**
Each file has an owner, a group, and permission bits for owner/group/other, each with read(4)/write(2)/execute(1). E.g. `755` = owner rwx, group r-x, other r-x. `chmod` changes bits, `chown` changes ownership. Directories need execute permission to be entered.

**2. Difference between SIGTERM and SIGKILL?**
SIGTERM (15) politely asks a process to terminate, allowing it to clean up (close files, flush buffers) — it's the default for `kill`. SIGKILL (9) forcibly terminates immediately and cannot be caught or ignored, risking data loss. Always try SIGTERM first.

**3. What does `set -euo pipefail` do?**
`-e` exits on any command failure, `-u` errors on unset variables, and `-o pipefail` makes a pipeline fail if any command in it fails (not just the last). Together they make scripts fail fast and safely instead of silently continuing.

**4. How do you find what's using a port?**
`ss -tulpn` lists listening sockets with owning processes, or `lsof -i :PORT` shows exactly which process holds a port. Useful for "address already in use" errors.

**5. Hard link vs symbolic link?**
A hard link is another directory entry pointing to the same inode (same data); it works only within a filesystem and survives deletion of the original. A symlink is a special file pointing to a path; it can cross filesystems and breaks if the target is removed.

**6. How would you triage a server that's suddenly slow?**
Check `uptime` (load vs CPU count), `free -h` (memory/swap), `df -h` (disk full?), `top`/`htop` (which process), `iostat`/`iotop` (disk I/O), `ss` (connections), and logs via `journalctl -p err` and `dmesg` (OOM killer). Narrow from resource to process to root cause.

**7. What is the difference between `>` and `>>`?**
`>` redirects stdout to a file, overwriting it. `>>` appends to the file. Use `2>` for stderr and `2>&1` to merge stderr into stdout.

**8. What is load average and how do you interpret it?**
It's the average number of processes running or waiting (including uninterruptible I/O) over 1/5/15 minutes. Compare it to CPU count: a load equal to the core count means full utilization; consistently higher indicates contention/backlog.

**9. What is systemd and why use it over background scripts?**
systemd is the init system and service manager. It supervises services with automatic restart, dependency ordering, resource control (cgroups), centralized logging (journald), and boot-time enablement — far more robust than `nohup &` scripts.

**10. How do pipes and redirection differ?**
A pipe (`|`) connects one command's stdout to another command's stdin, chaining programs. Redirection (`>`, `<`) connects a command's streams to files. Pipes compose programs; redirection connects programs to files.

**11. How do you search text across many files?**
`grep -rn "pattern" dir/` recursively with line numbers. Combine with `awk`/`sed` for extraction/transformation, and `-i` (case-insensitive), `-v` (invert), `-E` (regex) as needed.

**12. What are `/proc` and `/sys`?**
Virtual (in-memory) filesystems exposing kernel and process information. `/proc/<pid>` shows per-process details; `/proc/cpuinfo`, `/proc/meminfo` expose system info; `/sys` exposes device/kernel objects. Reading them reflects live kernel state.

**13. How do environment variables propagate?**
Variables set with `export` are inherited by child processes; without `export` they're shell-local. Config files like `~/.bashrc`/`~/.profile` set them at shell startup. Cron and systemd have minimal environments, so use absolute paths and explicit env settings.

**14. What does `chmod +s` (setuid) do and why is it risky?**
setuid makes an executable run with the file owner's privileges (often root) regardless of who runs it. It's how tools like `passwd` work, but it's a common privilege-escalation vector, so setuid binaries must be carefully audited.

**15. How do you schedule recurring tasks?**
Traditionally with `cron` (`crontab -e`, five time fields + command). Modern systems favor systemd timers (more flexible, integrated logging, dependency handling). Always use absolute paths and log output for reliability.
