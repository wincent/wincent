local M = {}

function M:setup()
	local service = { kind = "scope", run = "rclone" }
	if vf.rclone then
		vf.rclone["*"] = service
	else
		vf.rclone = { ["*"] = service }
	end
end

function M:provide(job)
	local ops = require(".ops")
	if ops[job.op] then
		return ops[job.op](job)
	else
		return false, require(".rc").error("Unsupported", "Unsupported rclone operation: %s", job.op)
	end
end

return M
