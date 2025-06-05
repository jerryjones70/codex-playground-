import scene
import random
import math

class Dot:
    """
    Represents a single moving dot on the screen.
    Handles its position, movement, color, and collision detection.
    """
    def __init__(self, x, y, radius, color, speed_min=2, speed_max=5):
        self.x = x
        self.y = y
        self.radius = radius
        self.color = color # This will be a (R, G, B, A) tuple
        
        # Assign a unique ID to each dot for collision tracking
        self.id = random.randint(0, 1_000_000_000) 
        
        # Generate a random initial direction and speed for the dot
        angle = random.uniform(0, 2 * math.pi)
        speed = random.uniform(speed_min, speed_max)
        self.dx = speed * math.cos(angle)
        self.dy = speed * math.sin(angle)

    def update(self, screen_width, screen_height):
        """
        Updates the dot's position and handles bouncing off screen edges.
        """
        self.x += self.dx
        self.y += self.dy

        # Reverse direction if the dot hits the horizontal edges
        if self.x - self.radius < 0:
            self.x = self.radius # Reposition to prevent sticking
            self.dx *= -1
        elif self.x + self.radius > screen_width:
            self.x = screen_width - self.radius # Reposition to prevent sticking
            self.dx *= -1

        # Reverse direction if the dot hits the vertical edges
        if self.y - self.radius < 0:
            self.y = self.radius # Reposition to prevent sticking
            self.dy *= -1
        elif self.y + self.radius > screen_height:
            self.y = screen_height - self.radius # Reposition to prevent sticking
            self.dy *= -1

    def draw(self):
        """
        Draws the dot on the screen using its color and position.
        """
        # scene.fill expects (R, G, B, A) which is correctly handled by unpacking self.color
        scene.fill(*self.color) 
        # Draw a circle (ellipse with equal width and height)
        scene.ellipse(self.x - self.radius, self.y - self.radius, self.radius * 2, self.radius * 2)

    def collides_with(self, other_dot):
        """
        Checks if this dot is colliding (overlapping) with another dot.
        Collision is detected if the distance between their centers is less than the sum of their radii.
        """
        distance = math.sqrt((self.x - other_dot.x)**2 + (self.y - other_dot.y)**2)
        return distance < (self.radius + other_dot.radius)

class MyScene(scene.Scene):
    """
    The main scene for the simulation.
    Manages all dots, their updates, collision detection, and spawning new dots.
    """
    def setup(self):
        """
        Called once when the scene is loaded, and also when the reset button is pressed.
        Sets up the background and initializes the starting dots.
        """
        # Set background to white (R, G, B) - no alpha channel here as scene.background expects 3 args
        self.background_color = (1, 1, 1) 
        self.dots = [] # List to hold all active dot objects
        self.max_dots = 25 # Maximum number of dots allowed to prevent overwhelming the screen
        self.spawn_cooldown_duration = 1.0 # Cooldown in seconds for red-blue spawning
        self.kill_cooldown_duration = 0.5 # Cooldown in seconds for black dot killing

        # Dictionary to track which pairs have recently spawned a dot
        # Key: tuple(sorted(dot1.id, dot2.id)), Value: timestamp of last spawn
        self.spawned_pairs_cooldown = {} 
        # Dictionary to track when a black dot last killed another dot
        # Key: killer_dot.id, Value: timestamp of last kill
        self.killer_cooldown = {}

        # Create the initial red dot
        self.dots.append(Dot(random.uniform(50, self.size.w - 50), # Random x position
                             random.uniform(50, self.size.h - 50), # Random y position
                             20, # Radius
                             (1, 0, 0, 1))) # Red color (R, G, B, A) for the dot itself

        # Create the initial blue dot
        self.dots.append(Dot(random.uniform(50, self.size.w - 50), 
                             random.uniform(50, self.size.h - 50), 
                             20, 
                             (0, 0, 1, 1))) # Blue color (R, G, B, A) for the dot itself

        # Create the initial black dot (the killer)
        self.dots.append(Dot(random.uniform(50, self.size.w - 50), 
                             random.uniform(50, self.size.h - 50), 
                             20, # Same radius as others
                             (0, 0, 0, 1))) # Black color (R, G, B, A)

        # --- Reset Button Setup ---
        button_width = 150
        button_height = 50
        # Calculate x to center the button
        button_x = (self.size.w - button_width) / 2
        # Position button 20 units from the bottom edge
        button_y = 20 
        self.reset_button_rect = scene.Rect(button_x, button_y, button_width, button_height)
        self.reset_button_text = "Reset"
        self.reset_button_color = (0.2, 0.2, 0.2, 1) # Dark grey button
        self.reset_button_text_color = (1, 1, 1, 1) # White text

    def update(self):
        """
        Called for every frame of the animation.
        Updates dot positions, checks for collisions, and handles new dot spawning/killing.
        """
        # Update the position of all dots
        for dot in self.dots:
            dot.update(self.size.w, self.size.h)

        new_dots_to_add = []
        dots_to_remove = set() # Use a set to store dots to be removed (prevents duplicates)
        
        current_time = self.t # Current time in seconds since scene started

        # Clean up old entries from the spawn cooldown dictionary
        keys_to_remove_spawn = [pair_key for pair_key, timestamp in self.spawned_pairs_cooldown.items() 
                                if current_time - timestamp > self.spawn_cooldown_duration]
        for key in keys_to_remove_spawn:
            del self.spawned_pairs_cooldown[key]

        # Clean up old entries from the killer cooldown dictionary
        keys_to_remove_kill = [killer_id for killer_id, timestamp in self.killer_cooldown.items()
                               if current_time - timestamp > self.kill_cooldown_duration]
        for key in keys_to_remove_kill:
            del self.killer_cooldown[key]

        # --- Collision detection for spawning new dots (red-blue collisions) ---
        # Iterate through all unique pairs of dots
        # Create a copy of self.dots to iterate over, as self.dots might change during iteration
        current_dots = list(self.dots) 
        for i in range(len(current_dots)):
            for j in range(i + 1, len(current_dots)): 
                dot1 = current_dots[i]
                dot2 = current_dots[j]

                # Ensure dots are still in the main list (not removed by another collision)
                if dot1 in self.dots and dot2 in self.dots:
                    # Only consider collisions between a red dot and a blue dot
                    is_red_blue_collision = (dot1.color == (1, 0, 0, 1) and dot2.color == (0, 0, 1, 1)) or \
                                            (dot1.color == (0, 0, 1, 1) and dot2.color == (1, 0, 0, 1))
                    
                    if is_red_blue_collision and dot1.collides_with(dot2):
                        # Create a unique key for this pair to track cooldown
                        pair_key = tuple(sorted((dot1.id, dot2.id)))
                        
                        # If this pair hasn't spawned a dot recently AND we are below the max dot limit
                        if pair_key not in self.spawned_pairs_cooldown and len(self.dots) < self.max_dots:
                            # Randomly choose red or blue for the new dot's color
                            new_dot_color = random.choice([(1, 0, 0, 1), (0, 0, 1, 1)]) 
                            # Randomly choose a position for the new dot
                            new_dot_x = random.uniform(50, self.size.w - 50)
                            new_dot_y = random.uniform(50, self.size.h - 50)
                            
                            # Add the new dot to a temporary list
                            new_dots_to_add.append(Dot(new_dot_x, new_dot_y, 20, new_dot_color))
                            
                            # Mark this pair as having spawned a dot, with the current time
                            self.spawned_pairs_cooldown[pair_key] = current_time

        # --- Collision detection for black dot killing red/blue dots ---
        # Iterate through all dots to find the killer dot(s)
        # Create a copy of self.dots to iterate over, as self.dots might change during iteration
        current_dots = list(self.dots) 
        for i in range(len(current_dots)):
            killer_dot = current_dots[i]
            # Check if the current dot is a black dot and is still in the main list
            if killer_dot.color == (0, 0, 0, 1) and killer_dot in self.dots: 
                # Check if this killer dot is on cooldown
                if killer_dot.id not in self.killer_cooldown:
                    # Iterate through all other dots to find targets
                    for j in range(len(current_dots)):
                        target_dot = current_dots[j]
                        # Ensure it's not the same dot, the target is red or blue, and the target is still in the main list
                        if i != j and (target_dot.color == (1, 0, 0, 1) or target_dot.color == (0, 0, 1, 1)) and target_dot in self.dots:
                            if killer_dot.collides_with(target_dot):
                                # Add the target dot to the set of dots to be removed
                                dots_to_remove.add(target_dot)
                                # Put the killer dot on cooldown after a successful kill
                                self.killer_cooldown[killer_dot.id] = current_time
                                # Break from this inner loop to allow killer to only kill one per frame per collision
                                break 

        # Add all newly created dots to the main dots list
        self.dots.extend(new_dots_to_add)

        # Remove all dots marked for removal. 
        # This creates a new list excluding the dots in dots_to_remove.
        self.dots = [dot for dot in self.dots if dot not in dots_to_remove]

    def draw(self):
        """
        Called for every frame of the animation after update.
        Clears the screen and draws all active dots, and the reset button.
        """
        # Clear the screen with the background color (R, G, B)
        scene.background(self.background_color[0], self.background_color[1], self.background_color[2])
        
        # Draw each dot
        for dot in self.dots:
            dot.draw()

        # --- Draw Reset Button ---
        scene.fill(*self.reset_button_color)
        scene.rect(*self.reset_button_rect) # Unpack the Rect object for x, y, width, height

        scene.tint(*self.reset_button_text_color)
        # Center the text on the button
        text_x = self.reset_button_rect.x + self.reset_button_rect.width / 2
        text_y = self.reset_button_rect.y + self.reset_button_rect.height / 2
        
        # Pass font name and size as separate keyword arguments
        scene.text(self.reset_button_text, font_name='HelveticaNeue-Bold', font_size=20, x=text_x, y=text_y)

    def touch_began(self, touch):
        """
        Called when a touch begins on the screen.
        Checks if the reset button was touched.
        """
        if self.reset_button_rect.contains_point(touch.location):
            # If the reset button was touched, re-run the setup method
            self.setup()
            # Clear cooldowns immediately on reset
            self.spawned_pairs_cooldown = {}
            self.killer_cooldown = {}


# This block ensures the scene runs only when the script is executed directly
if __name__ == '__main__':
    # Start the scene simulation
    scene.run(MyScene())
