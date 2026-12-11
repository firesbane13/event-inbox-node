# Requirements

A Node server that takes a device reading. The event is `device.reading.uploaded`.

## Behavior

1. A device reading can arrive more than once. A network failure makes the sender try again.
2. The server accepts that retry.
3. The reading is applied once.

## Runs alone

- A stranger can clone this folder, fork it, or download the zip and run it.
- Sample input lives in this folder.
- Defaults run on a laptop.
- A lockfile is committed.
- This folder is enough. No other repo, account, or paid key.

## README

The first screen tells a stranger:

- what this is
- how to run it
- how to see the behavior
- how to run the tests

## Tests

Tests name the failure. A stranger can send the reading twice, see it land once, and run the tests.

## Done

Someone who has never seen this chat can follow the README and see that behavior.
