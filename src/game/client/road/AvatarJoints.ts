export class AvatarJoints {
  protected readonly bones = new Map<string, Motor6D>();
  private readonly added: RBXScriptConnection;
  constructor(readonly avatar: Model) {
    const find = (item: Instance) => {
      if (item.IsA('Motor6D')) this.bones.set(item.Name, item);
    };
    for (const item of avatar.GetDescendants()) find(item);
    this.added = avatar.DescendantAdded.Connect(find);
  }

  release() {
    this.added.Disconnect();
    // La marcha puede estar suspendida si quien mira está lejos del personaje.
    for (const name of [
      'Root',
      'RootJoint',
      'Waist',
      'Neck',
      'LeftWrist',
      'RightWrist',
      'LeftElbow',
      'RightElbow',
      'LeftShoulder',
      'RightShoulder',
      'Left Shoulder',
      'Right Shoulder',
      'Left Hip',
      'Right Hip',
      'LeftHip',
      'RightHip',
      'LeftKnee',
      'RightKnee',
      'LeftAnkle',
      'RightAnkle',
    ]) {
      const motor = this.bones.get(name);
      if (motor?.Parent) motor.Transform = CFrame.identity;
    }
  }
}
