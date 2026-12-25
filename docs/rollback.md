# Going back

Every change starts with a private backup of the files it is about to change, including which ones did not exist. The command prints its name.

    sh scripts/install.sh backups
    sh scripts/install.sh restore 20261223T094924Z-install-95771

Run `restore` from the 1.3.0 release folder. A backup also holds a copy of the installer, so the command printed before each change works on its own, even after an update or a removal. To go back two versions, restore the newest backup first. `remove` works in two steps, the rule and then the package, and prints a command to go back before each step that changes something. To undo it, run the commands it printed, the last one first. If the policy was already off, that is only the command for the package, and the policy stays off afterwards. If it prints none, it removed no files, at most empty package folders.

- It returns the exact files and modes from before that change. Files that did not exist are removed.
- It stops with exit code 3, names the files and changes nothing if the content or mode of one of them was changed after that. Save your edited file elsewhere, then put only that file into the state the restore would give it. If the message says `backup -`, the file did not exist: delete it. Otherwise copy it from the backup you are restoring, where FILE is the path the message names, without your home folder:

      cp -p ~/.dev-harness-backups/BACKUP/files/FILE ~/FILE

  If its folder is gone too, create that first, for example with `mkdir -p ~/.claude/rules`. Then run `restore` again, and merge your edit. A file you put back by hand is not part of the backup that this `restore` makes, so keep your saved copy: undoing the restore does not bring it back. This works for every backup, also when you undo a restore of your own version of the rule. Do not run `install` for this, because it also replaces other files you edited.
- It stops if the backup is damaged or incomplete.
- Running it twice is safe, and a restore can itself be undone, except for files you put back by hand.

**If an installation or update is interrupted,** `verify` fails and the installer never says that it succeeded. Go back with the command it printed before the first change, then try again. Or run `install` from a complete release folder, which you get with `git clone https://github.com/hoanghadu/dev-harness.git`.

Backups are not deleted automatically. Once you no longer need them, delete folders in `~/.dev-harness-backups` yourself.
