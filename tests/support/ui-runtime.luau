-- Servicios de un cliente con paneles. Cada prueba abre su propia instancia de los lugares compilados.
local r = require("@lune/roblox")
local open = require("./chapter-runtime")
return function(place)
	local rt = open(place or "lobby")
	local test, game, req = rt.test, rt.game, rt.req
	local scripts = game.StarterPlayer.StarterPlayerScripts
	local common = scripts.Common
	local player = r.Instance.new("Player")
	player.Parent = game:GetService("Players")
	local gui = r.Instance.new("PlayerGui")
	gui.Parent = player
	game.Players.LocalPlayer = player
	local camera = r.Instance.new("Camera")
	camera.Parent = game.Workspace
	camera.ViewportSize = r.Vector2.new(1280, 720)
	game.Workspace.CurrentCamera = camera
	local device = { mode = "gamepad", tv = false, cursor = false }
	local modes = rt.signal()
	function device:use(mode)
		self.mode = mode
		modes:Fire(mode)
	end
	local actions = {}
	local selected = rt.signal()
	local services = test.services
	services.GuiService = {
		GetPropertyChangedSignal = function(_, key)
			return if key == "SelectedObject" then selected else rt.signal()
		end,
		Select = function() end,
		ReducedMotionEnabled = false,
	}
	services.VRService = { VREnabled = false }
	test.services.GamepadService = { GetPropertyChangedSignal = rt.signal }
	test.services.ContextActionService = {
		BindAction = function(_, key, fn) actions[key] = fn end,
		BindActionAtPriority = function(_, key, fn)
			actions[key] = fn
		end,
		UnbindAction = function(_, key)
			actions[key] = nil
		end,
	}
	test.provide(common.Input, {
		isTenFoot = function()
			return device.tv
		end,
		isGamepadCursorOn = function()
			return device.cursor
		end,
		inputMode = function()
			return device.mode
		end,
		glyphFor = function(key, pad)
			if device.mode == "gamepad" and pad then return { text = pad.Name:gsub("Button", "") } end
			if device.mode == "keyboard" and key then return { text = key.Name } end
			return {}
		end,
		InputModeChanged = {
			connect = function(_, callback)
				local link = modes:Connect(callback)
				return { disconnect = function() link:Disconnect() end }
			end,
		},
		rumble = function() end,
	})
	rt.events("UserInputService", { "InputBegan", "InputEnded", "InputChanged", "WindowFocusReleased" })
	rt.events("Instance", { "ChildRemoved", "AttributeChanged" })
	rt.events("Sound", { "Ended", "Loaded" })
	rt.events("GuiButton", { "Activated", "MouseEnter", "MouseLeave", "MouseButton1Down", "MouseButton1Up" })
	rt.events("GuiObject", { "InputBegan", "InputEnded", "SelectionGained", "SelectionLost" })
	r.implementMethod("Players", "GetPlayers", function()
		return { player }
	end)
	r.implementMethod("UserInputService", "GetFocusedTextBox", function()
		return nil
	end)
	r.implementMethod("ContentProvider", "PreloadAsync", function() end)
	r.implementMethod("Debris", "AddItem", function() end)
	for _, method in { "Play", "Pause", "Resume", "Stop" } do
		r.implementMethod("Sound", method, function() end)
	end
	local tweens = {}
	r.implementMethod("TweenService", "Create", function(_, obj, _, props)
		local completed = rt.signal()
		return {
			Completed = completed,
			Play = function()
				table.insert(tweens, obj)
				for k, v in props do
					obj[k] = v
				end
				completed:Fire(r.Enum.PlaybackState.Completed)
			end,
			Cancel = function() end,
		}
	end)
	local changed, attributes = {}, {}
	r.implementMethod("Instance", "GetAttributeChangedSignal", function(inst, key)
		attributes[inst] = attributes[inst] or {}
		attributes[inst][key] = attributes[inst][key] or rt.signal()
		return attributes[inst][key]
	end)
	r.implementMethod("Instance", "GetPropertyChangedSignal", function(inst, key)
		if inst:IsA("ScreenGui") and key == "AbsoluteSize" then
			inst.AbsoluteSize = game.Workspace.CurrentCamera.ViewportSize
		end
		changed[inst] = changed[inst] or {}
		changed[inst][key] = changed[inst][key] or rt.signal()
		return changed[inst][key]
	end)

	rt.scripts, rt.common, rt.gui, rt.camera, rt.player = scripts, common, gui, camera, player
	rt.actions, rt.changed, rt.device, rt.selected, rt.tweens = actions, changed, device, selected, tweens
	function rt.viewport(width, height)
		local current = game.Workspace.CurrentCamera
		current.ViewportSize = r.Vector2.new(width, height)
		if changed[current] and changed[current].ViewportSize then changed[current].ViewportSize:Fire() end
		for _, layer in gui:GetChildren() do
			if layer:IsA("ScreenGui") then layer.AbsoluteSize = current.ViewportSize end
			if changed[layer] and changed[layer].AbsoluteSize then changed[layer].AbsoluteSize:Fire() end
		end
	end
	function rt.attribute(instance, key, value)
		instance:SetAttribute(key, value)
		if attributes[instance] and attributes[instance][key] then attributes[instance][key]:Fire() end
		instance.AttributeChanged:Fire(key)
	end
	function rt.show(frame, visible)
		frame.Visible = visible
		changed[frame].Visible:Fire()
	end
	-- Al quitar filas, Roblox dispara Destroying. Lune necesita emitirlo explícitamente.
	function rt.simulateLists(ui)
		local clear = ui.clearList
		ui.clearList = function(list)
			for _, row in list:GetChildren() do
				if row:IsA("GuiObject") then
					for _, item in row:GetDescendants() do item.Destroying:Fire() end
					row.Destroying:Fire()
				end
			end
			clear(list)
		end
		local rebuild = ui.rebuildKeepingSelection
		ui.rebuildKeepingSelection = function(frame, build)
			rebuild(frame, function()
				-- Roblox quita el foco al destruir la selección anterior.
				local selected = test.services.GuiService.SelectedObject
				if selected and selected:IsDescendantOf(frame) then
					test.services.GuiService.SelectedObject = nil
				end
				build()
				for _, item in frame:GetDescendants() do
					if item:IsA("GuiObject") then
						item.AbsolutePosition =
							r.Vector2.new(item.Position.X.Scale * 400, item.LayoutOrder * 100 + item.Position.Y.Offset)
						item.AbsoluteSize = r.Vector2.new(100, 44)
					end
				end
			end)
		end
	end
	return rt
end
