# Going back

Every change starts with a private backup of the files it is about to change, including which ones did not exist. The command prints its name.

    sh scripts/install.sh backups
    sh scripts/install.sh restore 20261223T094924Z-install-95771

Run `restore` from the 1.0.12 release folder. A backup made by 1.0.10 or later also holds a copy of the installer, so the command printed before each change works on its own, even after an update or a removal. It also reads backups made by 1.0.1. Those do not record the new mode of an updated file, so a later change of only its mode goes unnoticed. The older installed scripts cannot read newer backups, and 1.0.0 has no `restore` at all. To go back two versions, restore the newest backup first. `remove` works in two steps, the rule and then the package, and prints a command to go back before each step that changes something. To undo it, run the commands it printed, the last one first. If the policy was already off, that is only the command for the package, and the policy stays off afterwards. If it prints none, it removed no files, at most empty package folders.

- It returns the exact files and modes from before that change. Files that did not exist are removed.
- It stops with exit code 3, names the files and changes nothing if the content or mode of one of them was changed after that. Save your edited file elsewhere, then put only that file into the state the restore would give it. If the message says `backup -`, the file did not exist: delete it. Otherwise copy it from the backup you are restoring, where FILE is the path the message names, without your home folder:

      cp -p ~/dev-harness-policy-backups/BACKUP/files/FILE ~/FILE

  If its folder is gone too, create that first, for example with `mkdir -p ~/.claude/rules`. Then run `restore` again, and merge your edit. A file you put back by hand is not part of the backup that this `restore` makes, so keep your saved copy: undoing the restore does not bring it back. This works for every backup, also when you undo a restore of your own version of the rule. Do not run `install` for this, because it also replaces other files you edited.
- It stops if the backup is damaged or incomplete.
- Running it twice is safe, and a restore can itself be undone, except for files you put back by hand.

**If an installation or update is interrupted,** `verify` fails and the installer never says that it succeeded. Go back with the command it printed before the first change, then try again. Or run `install` from a complete release folder, which you get with `git clone https://github.com/hoanghadu/dev-harness.git`.

Backups are not deleted automatically. Once you no longer need them, delete folders in `~/dev-harness-policy-backups` yourself.
