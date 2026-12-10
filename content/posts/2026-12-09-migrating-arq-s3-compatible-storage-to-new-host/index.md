---
title: Migrating Arq S3-Compatible Storage to new host
date: "2026-12-09T18:08:51-08:00"
interactive: false
tags:
  - arq
  - backup
  - tools
---

I use [Arq 7](https://www.arqbackup.com/) to backup files on my laptop to various destinations. One of those locations is [Garage](https://garagehq.deuxfleurs.fr/) which is a S3 compatible object store hosted on my Synology NAS (I do this because Synology support for TimeMachine is horrifically bad).

I ran into an issue when travelling, I had set the hostname to the local IP of my NAS when setting up the Storage Location in Arq. This value cannot be edited in the UI once set. The [docs](https://www.arqbackup.com/documentation/arq7/English.lproj/movingToNewComputer.html) suggest the solution is to migrate to a new backup plan. This seemed excessive for a hostname change so I prodded around to find out how to change that value directly.

On my Mac, I found Arq’s configuration was stored in a root-owned SQLite database:

```shell
/Library/Application\ Support/ArqAgent/server.db
```

Before we update the value we need to shut down the Arq background agent so we don't corrupt the database when updating the record:

```shell
sudo launchctl bootout system /Library/LaunchDaemons/com.haystacksoftware.arqagent.plist
```

After running this you'll still see the Arq icon in the menu bar. We can confirm the agent is not running by executing:

```shell
$ pgrep -fl 'ArqAgent.app/Contents/MacOS/ArqAgent'
```

There should be no output.

---

Next let's take a look at the DB schema:

```shell
$ cd /Library/Application\ Support/ArqAgent/
$ sudo sqlite3 -readonly server.db '.schema storage_locations'
CREATE TABLE storage_locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  active INTEGER NOT NULL, created_time REAL NOT NULL,
  updated_time REAL NOT NULL, name TEXT NOT NULL,
  plan_type TEXT NOT NULL, provider_type TEXT NOT NULL,
  username TEXT, password TEXT, private_key_path TEXT,
  private_key_passphrase TEXT, hostname TEXT,
  port INTEGER, use_ssl INTEGER, path TEXT,
  region_name TEXT, json TEXT, sync_needed INTEGER NOT NULL DEFAULT 1
);

```

Despite this schema we find the configuration we want to change in a column named `json`.

```shell
sqlite3 -readonly -box -header server.db "

SELECT id, active,
       json_extract(json, '$.name') AS name,
       json_extract(json, '$.hostname') AS hostname,
       json_extract(json, '$.port') AS port,
       json_extract(json, '$.useSSL') AS use_ssl
FROM storage_locations
WHERE active = 1;
"
╭────┬────────┬────────┬─────────────────────┬──────┬─────────╮
│ id │ active │  name  │      hostname       │ port │ use_ssl │
╞════╪════════╪════════╪═════════════════════╪══════╪═════════╡
│  2 │      1 │ B2     │ api.backblazeb2.com │ NULL │       1 │
│  9 │      1 │ Garage │ 192.168.4.200       │ 3900 │       0 │
╰────┴────────┴────────┴─────────────────────┴──────┴─────────╯
```

> [!WARNING]
> At this point it would be good to take a backup of the database before we
> modify it.

```shell
sudo cp -p "/Library/Application Support/ArqAgent/server.db" $HOME/server.db.before-hostname-change
```

We are now ready to modify the entry using the ID from the table result above (id=9):

```shell
$ sudo sqlite3 "/Library/Application Support/ArqAgent/server.db"
SQLite version 3.54.0 2026-04-09 12:25:13
Enter ".help" for usage hints.
SQLite-3.54 server.db-> UPDATE storage_locations
                        SET json = json_set(
                            json,
                            '$.hostname', 'myserver.tailnet.ts.net',
                            '$.port', 3943,
                            '$.useSSL', json('true')
                        )
                        WHERE id = 9 AND active = 1;
                        PRAGMA integrity_check;
```

We can use the SELECT SQL statement from before to check our update has been applied and then run `.quit` to exit.

Finally, we can restart the agent to pickup the changes:

```shell
sudo launchctl bootstrap system /Library/LaunchDaemons/com.haystacksoftware.arqagent.plist
```

And our changes are viewable in the Arq UI:

![Updated Arq Storage Location](../_images/2026-12-09-migrating-arq-s3-compatible-storage-to-new-host/arq_updated.png)
