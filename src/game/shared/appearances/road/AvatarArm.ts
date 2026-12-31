// Copia visual local. El esqueleto del personaje sigue en manos de PlayerAnimation.
// Se conservan los MeshPart, SurfaceAppearance, texturas y mallas del avatar cargado.
function limb(source: BasePart, model: Model) {
  const part = source.Clone();
  for (const child of part.GetDescendants()) {
    if (
      child.IsA('JointInstance') ||
      child.IsA('Constraint') ||
      child.IsA('WeldConstraint') ||
      child.IsA('LuaSourceContainer') ||
      child.IsA('BasePart') ||
      child.IsA('Sound')
    )
      child.Destroy();
  }
  part.Anchored = true;
  part.CanCollide = false;
  part.CanTouch = false;
  part.CanQuery = false;
  part.LocalTransparencyModifier = 0;
  part.Parent = model;
  return part;
}

export function avatarArm(avatar: Model, side: 'Right' | 'Left' = 'Right') {
  const body = avatar.FindFirstChildOfClass('Humanoid');
  if (!body) return;
  const r6 = body.RigType === Enum.HumanoidRigType.R6;
  const names = r6 ? [side + ' Arm'] : [side + 'Hand', side + 'LowerArm', side + 'UpperArm'];
  const sources: BasePart[] = [];
  for (const name of names) {
    const source = avatar.FindFirstChild(name);
    if (!source?.IsA('BasePart') || !source.Archivable) return;
    sources.push(source);
  }
  const model = new Instance('Model');
  model.Name = 'AlarmArm';
  const parts = sources.map((source) => limb(source, model));
  const mannequin = new Instance('Humanoid');
  mannequin.RequiresNeck = false;
  mannequin.EvaluateStateMachine = false;
  mannequin.AutomaticScalingEnabled = false;
  mannequin.RigType = body.RigType;
  mannequin.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
  mannequin.Parent = model;
  for (const item of avatar.GetChildren()) {
    if (item.Archivable && (item.IsA('Shirt') || item.IsA('BodyColors') || item.IsA('CharacterMesh')))
      item.Clone().Parent = model;
  }

  // El extremo proximal queda fuera del encuadre incluso con brazos cortos.
  // Solo se prolonga el último tramo, nunca se ensancha la mano.
  const proximal = parts[parts.size() - 1];
  proximal.Size = new Vector3(proximal.Size.X, math.max(4, proximal.Size.Y), proximal.Size.Z);
  return { model, parts, avatar };
}
