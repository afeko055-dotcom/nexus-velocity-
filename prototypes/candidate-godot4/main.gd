extends Node3D

var elapsed := 0.0

@onready var player: CharacterBody3D = $Player
@onready var camera: Camera3D = $Camera

func _ready() -> void:
	set_process(true)

func _physics_process(delta: float) -> void:
	elapsed += delta
	var input_direction := Vector2(
		Input.get_axis("ui_left", "ui_right"),
		Input.get_axis("ui_up", "ui_down")
	)
	if player:
		var direction := Vector3(input_direction.x, 0.0, input_direction.y)
		player.velocity.x = direction.x * 5.0
		player.velocity.z = direction.z * 5.0
		if Input.is_action_just_pressed("ui_accept") and player.is_on_floor():
			player.velocity.y = 8.0
		if not player.is_on_floor():
			player.velocity.y -= 20.0 * delta
		else:
			player.velocity.y = 0.0
		player.move_and_slide()
	if player and camera:
		camera.global_position = camera.global_position.lerp(
			player.global_position + Vector3(0.0, 3.3, 13.0),
			1.0 - exp(-4.0 * delta)
		)
		camera.look_at(player.global_position + Vector3(0.0, 1.0, 0.0))
