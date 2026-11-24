# Recipe: lines with a sigh, laugh or breath (السطور اللي فيها رياكشن)

A voiced reaction is detected as an extra phrase, so the scripted phrases no longer match and every caption shifts early.

1. `measure_audio` the line. If it reports one phrase more than the script and the first phrase is short (0.2–0.5 s), that is the reaction.
2. Time words only over the real phrases: call `measure_audio` with the text, then drop the reaction phrase and re-spread the words over the remaining phrases (or offset all word times by the reaction's end).
3. On screen: during the reaction, the camera is CLOSE on the character's face (zoom 1.7–1.9, slight tilt), no caption, no effect. The first word lands with a hop back.
4. A laugh in the middle of a line: a short pause in captions, camera push-in on the face.
5. Tell the user which lines had reactions and that their timing was adjusted.
