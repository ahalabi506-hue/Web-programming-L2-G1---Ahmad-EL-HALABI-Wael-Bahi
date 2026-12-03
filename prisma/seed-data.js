export const seedStory = {
  title: 'The Last Announcement',
  summary: 'At 00:47 a train pulls into a closed Paris station. Its last passenger is a voice you have heard all your life.',
  scenes: [
    ['Platform four', 'The clocks at Nation agree for the first time in years. They all say 00:47. A train glides in with its lights off. From the loudspeaker comes your grandmother’s voice, carefully pronouncing your name.\n\nYou buried her on a Thursday. You remember because the florists were closed.', false],
    ['The empty carriage', 'A single paper ticket lies on a blue seat. Someone has punched tomorrow’s date through it. The doors stay open, as if a very patient driver is letting you make up your mind.', false],
    ['The station office', 'Behind a dusty window, a tape machine turns. The woman at the desk wears a badge with no name. “Most people recognise the voice,” she says. “Few ask who is listening.”', false],
    ['The ticket punch', 'You fit the ticket into the brass jaws. The punch makes a hole the shape of your grandmother’s kitchen window. Through it you can smell coffee boiling over.', false],
    ['The tape cupboard', 'The reels are labelled with ordinary errands. Buy lemons. Come straight home. Call me when you arrive. One box, still empty, has your handwriting on the lid.', false],
    ['A borrowed minute', 'For one minute you are in her kitchen. You turn down the coffee before it spills. Neither of you tries to say anything big. When the minute is nearly over, she asks how you take yours these days.', true],
    ['Morning service', 'You take the stairs two at a time. At street level a baker is lifting his shutters. Your phone has one bar. You call your mother, who answers on the second ring and wants to know why on earth you are awake.', true],
    ['On the air', 'You hold the red button. “Take your time,” you tell whoever is out there. Across Paris, in a carriage you will never see, someone takes their hand off a closing door.', true]
  ],
  edges: [
    [0, 1, 'Step inside the train'], [0, 2, 'Find the station office'],
    [1, 3, 'Pick up the ticket'], [1, 0, 'Step back onto the platform'],
    [2, 4, 'Ask to see the tapes'], [2, 6, 'Take the stairs to the street'],
    [3, 5, 'Look through the punched ticket'], [3, 6, 'Leave the ticket on the seat'],
    [4, 7, 'Record a message'], [4, 2, 'Return to the woman at the desk']
  ]
};
