# rclone.yazi

Manage [100+ remote file services](https://rclone.org/#providers) supported by Rclone within Yazi.

Note that this plugin is currently experimental and requires Yazi nightly at the moment, if you run into any issues, please file a bug report.

## Installation

```sh
ya pkg add yazi-rs/plugins:rclone
```

## Usage

```lua
require("rclone"):setup()
```

Then you can use all the remotes you've configured in Rclone, for example, if you have a remote named `my-drive`:

```sh
yazi rclone://my-drive
```

To manage available remotes, run `rclone config` in your terminal. Restart Yazi after you've added/removed remotes.

## Advanced

If you don't want to use the remotes already configured in your Rclone and want to use this plugin independently, you can manually register remotes in your Yazi config `vfs.toml`:

```toml
[rclone.test]
kind         = "scope"
run          = "rclone"
root         = "/"
backend.type = "webdav"
backend.url  = "https://my-domain.com/"
backend.user = "yazi"
backend.pass = "fake-password"
```

Then launch Yazi with `yazi rclone://test` to manage files located at `my-domain.com` via the WebDAV protocol.

Here `backend.type = "webdav"` indicates that the WebDAV backend is being used, and all properties under `backend.` other than `type` are the parameters required to connect to that backend. For more available WebDAV parameters, see https://rclone.org/webdav/#standard-options

Similarly, you can change `type` to any other backend supported by Rclone (Amazon S3, OneDrive, Backblaze B2, etc.) to access different cloud services.

## License

This plugin is MIT-licensed. For more information check the [LICENSE](LICENSE) file.
