// The story, told in short scenes. before[n] plays ahead of level n, after[n] once it is first won.
// A line is [who, text]; who is a CREW id, a boss number (0..9), or null for the narrator.
export const CHAPTERS = [
  { title: 'The Deed', at: 1 }, { title: 'Paper Trail', at: 21 }, { title: 'The Landlords', at: 41 },
  { title: 'Low Water', at: 61 }, { title: 'High Tide', at: 81 },
];

export const before = {
  1: [
    [null, 'Shell Lane, Morning Bar. Forty hermit crabs, forty front doors, and one very good beach.'],
    ['pip', 'I was gone for ONE swim. There is a crab in my house. There is a crab in EVERY house.'],
    ['marina', 'They came in on last night’s tide with forts and a stack of paper. They are calling it an eviction.'],
    ['pip', 'Fine. Two can play at that. Pass me something heavy.'],
  ],
  3: [
    ['marina', 'Pip. PIP. Stop admiring your aim and look at the water.'],
    ['pip', 'Is that a wave?'],
    ['marina', 'That is not a wave. That is all of them. Throw things. Do not stop throwing things.'],
  ],
  10: [
    [0, 'Ah. The previous tenant. Lovely place. Bit of a draught.'],
    ['pip', 'That is my toothbrush, Barnaby.'],
    [0, 'I have a DEED. It is signed and everything. Now get off my sand.'],
  ],
  20: [
    [1, 'Brine and Daughters, fine shells let and sold. You must be the noise complaint.'],
    ['flint', 'She stamped every deed on the Lane. Not one of ’em was hers to stamp.'],
    [1, 'Details, darling. The tide emptied those shells. I merely filled them.'],
  ],
  21: [
    [null, 'Noon Shelf. The deeds lead here, to a counting house full of wet paper.'],
    ['clawdia', 'Every sale has the same second signature. Just a wave. Someone draws a very smug wave.'],
    ['marina', 'And the big tides started the week the sales did. I log the water every day. That is not weather.'],
  ],
  30: [
    [2, 'YOU. You ate my sandwich. Summer of the red kelp.'],
    ['flint', 'Scuttle, I have said sorry for eleven years.'],
    [2, 'It had PICKLE in it, Flint. No one gets past me.'],
  ],
  40: [
    [3, 'I keep the ledger. I keep everything. I have never let go of a thing in my life.'],
    ['clawdia', 'Then hold this.'],
  ],
  41: [
    [null, 'Ember Reach. The ledger names two landlords, and they own the whole sunset.'],
    ['tango', 'I danced here every night until the Baron put a fort on the dance floor.'],
    ['pip', 'So let us go and clear the dance floor.'],
  ],
  50: [
    [4, 'Captain Nip. I collect the rent. I also collect hats.'],
    ['tango', 'I would like to see you collect your teeth.'],
    [4, 'Crabs do not have— oh. OH. Right. Throw something, then.'],
  ],
  60: [
    [5, 'I do not move. Things move around me. Tenants, mostly.'],
    ['marina', 'Who moves the water, Baron?'],
    [5, 'She does. And she will hear about this. Eventually. I will send a very slow letter.'],
  ],
  61: [
    [null, 'Moon Pool. The water here goes out and does not come back when it should.'],
    ['wink', 'She has a gate down there. Opens it, floods a street. Shuts it, sells the street. I watched her do it.'],
    ['pip', 'You WATCHED?'],
    ['wink', 'I am one crab with very good eyes. Now we are six.'],
  ],
  70: [
    [6, 'I see your past, little crab. You left the back door open.'],
    ['pip', 'It was hot!'],
    [6, 'I also see your future. It is mostly me, winning.'],
  ],
  71: [
    ['wink', 'Good news. They have stopped coming from the right.'],
    ['clawdia', 'And the bad news?'],
    ['wink', 'They have stopped ONLY coming from the right.'],
  ],
  80: [
    [7, 'Gate’s mine. Built it, bolted it, sat on it. Nobody opens it but the Queen.'],
    ['flint', 'Good work, those bolts. Shame.'],
  ],
  81: [
    [null, 'Thunder Gut. The gate is open, the storm is in, and there is one house left on the hill.'],
    ['clawdia', 'If she shuts that gate again there is no Shell Lane to go home to.'],
    ['pip', 'Then she does not get to shut it.'],
  ],
  90: [
    [8, 'Admiral Riptide! Commander of the Queen’s fleet!'],
    ['wink', 'I count one crab.'],
    [8, 'A LEAN fleet!'],
  ],
  100: [
    [9, 'Forty little doors, and all of them mine. Do you know why? The tide comes when I call it.'],
    ['pip', 'The tide comes for everybody. That is what makes it the tide.'],
    [9, 'Then stand there, hermit, and let it.'],
  ],
};

export const after = {
  10: [
    [0, 'All right, ALL RIGHT. I only rent it! The Duchess does the paperwork!'],
    ['flint', 'Nice arm, kid. I sailed with worse. Room for an old hand and an anchor?'],
    [null, 'Old Flint joins the crew.'],
  ],
  20: [
    [1, 'My stamps! My beautiful stamps!'],
    ['clawdia', 'She evicted my kitchen. Nobody evicts my kitchen. I am coming with you, and I am bringing jellyfish.'],
    [null, 'Clawdia joins the crew.'],
  ],
  30: [[2, 'That was a good throw. ...Was it really a good sandwich?'], ['flint', 'Best I ever had, Scuttle.'], [2, 'Go on, then. The ledger is with Lady Limpet.']],
  40: [
    [3, 'Take it! Take the ledger! I have let go. It feels... horrible.'],
    ['tango', 'You throw like you mean it. My turn now. I know who owns the Reach, and I owe him a dance.'],
    [null, 'Tango joins the crew.'],
  ],
  50: [[4, 'Keep the hat. You have earned the hat.'], ['tango', 'I was always going to keep the hat.']],
  60: [
    [5, 'You moved me. Nobody has ever moved me.'],
    ['wink', 'Hello. I have been following you since Morning Bar. You are very loud. I can show you where the water goes.'],
    [null, 'Wink joins the crew.'],
  ],
  70: [[6, 'I did not see that coming. I will be honest, I never see anything coming.']],
  80: [[7, 'Huh. Bolts held. Hinges did not. Gate is yours. Tell her I want paying.']],
  90: [[8, 'The fleet... is sunk. Tell the Queen the fleet fought bravely.'], ['wink', 'The fleet is crying.']],
  100: [
    [9, 'But... it came when I CALLED.'],
    ['marina', 'You had a gate, love. We have got the key.'],
    [null, 'The water went back where it belonged. By morning there were forty crabs on Shell Lane and forty lights on.'],
    ['pip', 'Barnaby is still using my toothbrush.'],
  ],
};
