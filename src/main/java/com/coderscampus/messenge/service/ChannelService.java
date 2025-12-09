package com.coderscampus.messenge.service;

import com.coderscampus.messenge.dto.Channel;
import com.coderscampus.messenge.dto.Chat;
import com.coderscampus.messenge.repository.ChannelRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ChannelService {

    private final ChannelRepository channelRepo;

    public ChannelService(ChannelRepository channelRepo) {
        this.channelRepo = channelRepo;
        initializeDefaultChannels();
    }

    private void initializeDefaultChannels() {
        List<Channel> existingChannels = channelRepo.findAll();
        if (existingChannels.isEmpty()) {
            createChannel("Coder's Campus");
            createChannel("Discord");
            createChannel("Slack");
            createChannel("Skype");
            createChannel("Help");
        }
    }

    public Channel findById(Long id) {
        return channelRepo.findById(id);
    }

    public Channel save(Channel channel) {
        return channelRepo.save(channel);
    }

    public Channel save(Channel channel, Chat chat) {
        return channelRepo.saveMessage(channel, chat);
    }

    public List<Channel> findAll() {
        return channelRepo.findAll();
    }

    public List<Channel> getAllChannels() {
        return channelRepo.findAll();
    }

    public Channel createChannel(String name) {
        Channel channel = new Channel();
        channel.setName(name);
        return channelRepo.save(channel);
    }
    
    public boolean deleteChannel(Long channelId) {
        // Don't allow deleting default channels
        Channel channel = findById(channelId);
        if (channel == null) {
            return false;
        }
        
        String channelName = channel.getName().toLowerCase();
        if (channelName.equals("Coder's Campus") || channelName.equals("Discord") || 
            channelName.equals("Slack") || channelName.equals("Skype") || channelName.equals("Help")) {
            return false;
        }
        
        channelRepo.delete(channelId);
        return true;
    }

    public Channel findOrCreateDMChannel(String username1, String username2) {
        // Create a consistent DM channel name (alphabetically sorted usernames)
        String[] usernames = {username1, username2};
        java.util.Arrays.sort(usernames);
        String dmChannelName = "DM: " + usernames[0] + " & " + usernames[1];
        
        // Check if DM channel already exists
        List<Channel> allChannels = channelRepo.findAll();
        Channel existingDM = allChannels.stream()
                .filter(ch -> ch.getName().equals(dmChannelName))
                .findFirst()
                .orElse(null);
        
        if (existingDM != null) {
            return existingDM;
        }
        
        // Create new DM channel
        return createChannel(dmChannelName);
    }

    public List<Channel> getRegularChannels() {
        return channelRepo.findAll().stream()
                .filter(ch -> !ch.getName().startsWith("DM: "))
                .collect(java.util.stream.Collectors.toList());
    }

    public List<Channel> getDMChannels(String currentUsername) {
        return channelRepo.findAll().stream()
                .filter(ch -> ch.getName().startsWith("DM: "))
                .filter(ch -> {
                    // Extract usernames from DM channel name and check if current user is part of it
                    String name = ch.getName();
                    if (name.startsWith("DM: ")) {
                        String usersPart = name.substring(4); // Remove "DM: "
                        String[] usernames = usersPart.split(" & ");
                        return usernames.length == 2 && 
                               (usernames[0].equals(currentUsername) || usernames[1].equals(currentUsername));
                    }
                    return false;
                })
                .collect(java.util.stream.Collectors.toList());
    }

    public String getOtherUsernameFromDM(String dmChannelName, String currentUsername) {
        if (dmChannelName.startsWith("DM: ")) {
            String usersPart = dmChannelName.substring(4); // Remove "DM: "
            String[] usernames = usersPart.split(" & ");
            if (usernames.length == 2) {
                if (usernames[0].equals(currentUsername)) {
                    return usernames[1];
                } else if (usernames[1].equals(currentUsername)) {
                    return usernames[0];
                }
            }
        }
        return null;
    }
}