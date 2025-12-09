package com.coderscampus.messenge.web;

import com.coderscampus.messenge.dto.User;
import com.coderscampus.messenge.service.UserService;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Controller;
import org.springframework.ui.ModelMap;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Controller
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/")
    public String redirectToWelcomePage(HttpSession session) {
        // If user is already logged in, redirect to channels
        User user = (User) session.getAttribute("user");
        if (user != null) {
            return "redirect:/channels";
        }
        return "redirect:/welcome";
    }

    @GetMapping("/welcome")
    public String getWelcomePage(HttpSession session, ModelMap model) {
        // Check if user is already logged in
        User user = (User) session.getAttribute("user");
        if (user != null) {
            model.addAttribute("user", user);
        }
        return "welcome";
    }

    @PostMapping("/welcome")
    public String postWelcomePage() {
        return "redirect:/channel";
    }

    @ResponseBody
    @GetMapping("/users")
    public List<User> getUsers() {
        return userService.findAll();
    }

    @ResponseBody
    @PostMapping("/saveUser")
    public User saveUser(@RequestBody User user) {
        User existingUser = userService.userExists(user.getUsername());
        if (existingUser != null) {
            return existingUser;
        }
        return userService.save(user);
    }

    @PostMapping("/login")
    public String handleUserLogin(
            @RequestParam String username,
            @RequestParam String password,
            HttpSession session,
            ModelMap model) {

        if (username != null && password != null) {
            // Check if user exists
            User user = userService.userExists(username);
            if (user == null) {
                user = new User();
                user.setUsername(username);
                user.setPassword(password);
                userService.save(user);
            }

            // Store user in session
            session.setAttribute("user", user);
            model.addAttribute("user", user);

            // Redirect to intermediate page, then to channels
            return "redirect:/channel";
        }

        return "redirect:/welcome";
    }

    @GetMapping("/channel")
    public String getChannelPage(HttpSession session, ModelMap model) {
        User user = (User) session.getAttribute("user");
        if (user == null) {
            return "redirect:/welcome";
        }
        model.addAttribute("user", user);
        // Redirect to channels endpoint after a brief moment
        // This allows the welcome overlay to display
        return "redirect:/channels";
    }
}
