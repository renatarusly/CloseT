// Wardrobe Tracker JavaScript

class WardrobeTracker {
    constructor() {
        this.wardrobe = JSON.parse(localStorage.getItem('wardrobe')) || [];
        this.dailyLogs = JSON.parse(localStorage.getItem('dailyLogs')) || {};
        this.reminderSettings = JSON.parse(localStorage.getItem('reminderSettings')) || null;
        this.donatedItems = JSON.parse(localStorage.getItem('donatedItems')) || [];
        this.currentItemToDonate = null;
        
        // Category weights and CO2 calculation based on the provided data
        this.categoryWeights = {
            'tops': 0.3,
            'bottoms': 0.6,
            'dresses': 0.5,
            'outerwear': 1.0,
            'shoes': 0.8,
            'accessories': 0.2,
            'underwear': 0.1
        };
        
        // CO2 per kg for new items (25 kg CO₂ per kg of clothing)
        this.co2PerKg = 25.0;
        
        // Secondhand bonus (2-3 kg CO₂ saved)
        this.secondhandBonus = 2.5;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updateCurrentDate();
        this.loadWardrobe();
        this.checkReminder();
        this.updateAnalytics();
    }

    setupEventListeners() {
        // Navigation tabs (bottom nav)
        document.querySelectorAll('.nav-item').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const tabName = e.currentTarget.dataset.tab;
                this.switchTab(tabName);
            });
        });

        // Add clothes form
        document.getElementById('add-clothes-form').addEventListener('submit', (e) => this.addClothingItem(e));
        
        // Photo upload
        document.getElementById('clothing-photo').addEventListener('change', (e) => this.handlePhotoUpload(e));
        
        // Wardrobe filters
        const categoryFilter = document.getElementById('category-filter');
        if (categoryFilter) {
            categoryFilter.addEventListener('change', (e) => this.filterWardrobe());
        }

        // Log tab category filter
        const logCategoryFilter = document.getElementById('log-category-filter');
        if (logCategoryFilter) {
            logCategoryFilter.addEventListener('change', () => this.filterLogByCategory());
        }
        
        // Reminder modal
        const setReminderBtn = document.getElementById('set-reminder');
        const cancelReminderBtn = document.getElementById('cancel-reminder');
        if (setReminderBtn) setReminderBtn.addEventListener('click', () => this.setReminder());
        if (cancelReminderBtn) cancelReminderBtn.addEventListener('click', () => this.closeReminderModal());
        
        // Remove modal
        const removeBtn = document.getElementById('remove-item');
        const cancelDonateBtn = document.getElementById('cancel-donate');
        
        if (removeBtn) removeBtn.addEventListener('click', () => this.removeItem());
        if (cancelDonateBtn) cancelDonateBtn.addEventListener('click', () => this.closeDonateModal());
    }

    switchTab(tabName) {
        // Update active tab (bottom nav)
        document.querySelectorAll('.nav-item').forEach(tab => {
            tab.classList.remove('active');
            tab.querySelector('.nav-icon').classList.remove('active');
        });
        
        const activeTab = document.querySelector(`[data-tab="${tabName}"]`);
        if (activeTab) {
            activeTab.classList.add('active');
            activeTab.querySelector('.nav-icon').classList.add('active');
        }
        
        // Update active content
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        const activeContent = document.getElementById(tabName);
        if (activeContent) {
            activeContent.classList.add('active');
        }
        
        // Load specific tab content
        if (tabName === 'daily-log') {
            this.loadOutfitSelector();
            this.updateSelectedOutfit();
        } else if (tabName === 'wardrobe') {
            this.loadWardrobe();
        } else if (tabName === 'analytics') {
            this.updateAnalytics();
        }
    }

    updateCurrentDate() {
        const now = new Date();
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        document.getElementById('current-date').textContent = now.toLocaleDateString('en-US', options);
    }

    handlePhotoUpload(event) {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const preview = document.getElementById('photo-preview');
                preview.innerHTML = `<img src="${e.target.result}" alt="Clothing preview">`;
                preview.classList.add('has-image');

            };
            reader.readAsDataURL(file);
        }
    }

    addClothingItem(event) {
        event.preventDefault();
        
        const formData = new FormData(event.target);
        const photoFile = document.getElementById('clothing-photo').files[0];
        
        if (!photoFile) {
            this.showMessage('Please select a photo', 'error');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (e) => {
            const category = document.getElementById('clothing-category').value;
            const source = document.getElementById('clothing-source').value;
            const weight = this.categoryWeights[category] || 0.5;
            
            // Calculate CO2 saved based on category weight and source
            let co2Saved = 0;
            if (source === 'secondhand') {
                co2Saved = (weight * this.co2PerKg) + this.secondhandBonus;
            } else {
                co2Saved = weight * this.co2PerKg;
            }
            
            const newItem = {
                id: Date.now().toString(),
                name: document.getElementById('clothing-name').value,
                category: category,
                source: source,
                weight: weight,
                photo: e.target.result,
                dateAdded: new Date().toISOString(),
                wearCount: 0,
                lastWorn: null,
                co2Saved: co2Saved
            };
            
            this.wardrobe.push(newItem);
            this.saveWardrobe();
            this.showMessage('Clothing item added successfully!', 'success');
            event.target.reset();
            document.getElementById('photo-preview').innerHTML = '<div class="photo-placeholder"><i class="fas fa-camera"></i></div>';
            document.getElementById('photo-preview').classList.remove('has-image');
        };
        reader.readAsDataURL(photoFile);
    }

    getColorName(hexColor) {
        const colorMap = {
            '#000000': 'Black',
            '#FFFFFF': 'White',
            '#FF0000': 'Red',
            '#00FF00': 'Green',
            '#0000FF': 'Blue',
            '#FFFF00': 'Yellow',
            '#FF00FF': 'Magenta',
            '#00FFFF': 'Cyan',
            '#FFA500': 'Orange',
            '#800080': 'Purple',
            '#FFC0CB': 'Pink',
            '#A52A2A': 'Brown',
            '#808080': 'Gray',
            '#FFD700': 'Gold',
            '#C0C0C0': 'Silver'
        };
        return colorMap[hexColor.toUpperCase()] || 'Custom';
    }

    updateColorName(event) {
        const colorName = this.getColorName(event.target.value);
        document.getElementById('color-name').value = colorName;
    }

    loadOutfitSelector() {
        const selector = document.getElementById('outfit-selector');
        const newlyAddedContainer = document.getElementById('newly-added-items');
        
        if (!selector) return;
        
        // Load newly added items (items added in the last 7 days)
        this.loadNewlyAddedItems();
        
        selector.innerHTML = '';
        // Empty state when there's nothing in wardrobe
        if (!this.wardrobe || this.wardrobe.length === 0) {
            selector.innerHTML = `
                <div class="empty-state">
                    <div class="empty-title">No items yet</div>
                    <div class="empty-subtitle">Add your own clothing item first!</div>
                    <button class="empty-cta" onclick="window.wardrobeTracker && window.wardrobeTracker.switchTab('add-clothes')">+ Add Item</button>
                </div>
            `;
            return;
        }
        
        this.wardrobe.forEach(item => {
            const itemElement = document.createElement('div');
            itemElement.className = 'outfit-item-mobile';
            itemElement.dataset.itemId = item.id;
            itemElement.setAttribute('role', 'button');
            itemElement.setAttribute('tabindex', '0');
            itemElement.innerHTML = `
                <img src="${item.photo}" alt="${item.name}">
                <div class="item-name">${item.name}</div>
            `;
            
            itemElement.addEventListener('click', () => this.toggleOutfitItem(itemElement, item));
            itemElement.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    this.toggleOutfitItem(itemElement, item);
                }
            });
            selector.appendChild(itemElement);
        });
    }

    loadNewlyAddedItems() {
        const newlyAddedContainer = document.getElementById('newly-added-items');
        if (!newlyAddedContainer) return;
    
        newlyAddedContainer.innerHTML = '';
    
        // Hanya tampilkan item yang belum pernah dipakai (wearCount = 0)
        const neverWornItems = this.wardrobe
            .filter(item => (item.wearCount || 0) === 0)
            .sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded));
    
        if (neverWornItems.length === 0) {
            newlyAddedContainer.innerHTML = '<div class="empty-newly-added">No unworn items</div>';
            return;
        }
    
        neverWornItems.forEach(item => {
            const itemElement = document.createElement('div');
            itemElement.className = 'outfit-item-mobile newly-added-item';
            itemElement.dataset.itemId = item.id;
            itemElement.setAttribute('role', 'button');
            itemElement.setAttribute('tabindex', '0');
            itemElement.innerHTML = `
                <img src="${item.photo}" alt="${item.name}">
                <div class="item-name">${item.name}</div>
                <div class="new-badge">NEW</div>
            `;
    
            itemElement.addEventListener('click', () => this.toggleOutfitItem(itemElement, item));
            itemElement.addEventListener('keydown', ev => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    this.toggleOutfitItem(itemElement, item);
                }
            });
            newlyAddedContainer.appendChild(itemElement);
        });
    }
    
    toggleOutfitItem(element, item) {
        element.classList.toggle('selected');
        this.updateSelectedOutfit();
    }

    updateSelectedOutfit() {
        const selectedItems = document.querySelectorAll('.outfit-item-mobile.selected');
        const selectedContainer = document.getElementById('selected-items');
        if (!selectedContainer) return;
        
        selectedContainer.innerHTML = '';
        
        selectedItems.forEach(item => {
            const itemId = item.dataset.itemId;
            const wardrobeItem = this.wardrobe.find(w => w.id === itemId);
            
            const selectedItem = document.createElement('div');
            selectedItem.className = 'selected-item';
            selectedItem.innerHTML = `
                <img src="${wardrobeItem.photo}" alt="${wardrobeItem.name}">
                <span>${wardrobeItem.name}</span>
                <button class="remove-item" onclick="this.parentElement.remove(); document.querySelector('[data-item-id=\"${itemId}\"]').classList.remove('selected')">
                    <i class="fas fa-times"></i>
                </button>
            `;
            selectedContainer.appendChild(selectedItem);
        });
    }

    logDailyOutfit(event) {
        if (event) event.preventDefault();
        
        const selectedItems = document.querySelectorAll('.outfit-item-mobile.selected');
        if (selectedItems.length === 0) {
            this.showMessage('Please select at least one item for today\'s outfit', 'error');
            return;
        }
        
        const today = new Date().toDateString();
        const outfitItems = Array.from(selectedItems).map(item => item.dataset.itemId);
        
        // Update wear count for selected items
        outfitItems.forEach(itemId => {
            const item = this.wardrobe.find(w => w.id === itemId);
            if (item) {
                item.wearCount++;
                item.lastWorn = new Date().toISOString();
            }
        });
        
        // Log the outfit
        this.dailyLogs[today] = {
            date: today,
            items: outfitItems,
            timestamp: new Date().toISOString()
        };
        
        this.saveWardrobe();
        this.saveDailyLogs();
        this.loadNewlyAddedItems();
        this.loadWardrobe();
        this.showMessage('Today\'s outfit logged successfully!', 'success');
        
        // Clear selection
        document.querySelectorAll('.outfit-item-mobile.selected').forEach(item => {
            item.classList.remove('selected');
        });
        this.updateSelectedOutfit();
    }

    filterLogByCategory() {
        const filter = document.getElementById('log-category-filter');
        if (!filter) return;
        const value = filter.value;
        const selector = document.getElementById('outfit-selector');
        if (!selector) return;
        selector.querySelectorAll('.outfit-item-mobile').forEach(el => {
            const itemId = el.dataset.itemId;
            const item = this.wardrobe.find(w => w.id === itemId);
            const show = !value || (item && item.category === value);
            el.style.display = show ? '' : 'none';
        });
    }

    loadWardrobe() {
        const grid = document.getElementById('wardrobe-grid');
        if (!grid) return;
        
        grid.innerHTML = '';
        
        const filteredItems = this.getFilteredWardrobe();
        
        filteredItems.forEach(item => {
            const itemElement = document.createElement('div');
            itemElement.className = 'wardrobe-item-mobile';
            
            const reuseRate = this.calculateReuseRate(item);
            const reuseClass = reuseRate >= 70 ? 'reuse-high' : reuseRate >= 40 ? 'reuse-medium' : 'reuse-low';
            const reuseIcon = reuseRate >= 70 ? 'fas fa-leaf' : reuseRate >= 40 ? 'fas fa-recycle' : 'fas fa-exclamation-triangle';
            
            itemElement.innerHTML = `
                <div class="wardrobe-item-actions">
                    <button class="item-action-btn btn-donate" onclick="wardrobeTracker.openRemoveModal('${item.id}')" title="Remove Item">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
                <img src="${item.photo}" alt="${item.name}">
                <div class="item-name">${item.name}</div>
                <div class="item-category">${item.category}</div>
                <div class="item-stats">
                    Worn ${item.wearCount} times
                    ${item.lastWorn ? `<br>Last worn: ${new Date(item.lastWorn).toLocaleDateString()}` : ''}
                    <br><span class="item-source-text">${item.source}</span><br>
                
                </div>
            `;
            grid.appendChild(itemElement);
        });
    }

    getFilteredWardrobe() {
        const categoryFilterElement = document.getElementById('category-filter');
        const categoryFilter = categoryFilterElement ? categoryFilterElement.value : '';
        
        return this.wardrobe.filter(item => {
            const matchesCategory = !categoryFilter || item.category === categoryFilter;
            return matchesCategory;
        });
    }

    filterWardrobe() {
        this.loadWardrobe();
    }

    updateAnalytics() {
        this.updateMonthlyStats();
        this.updateEnvironmentalStats();
    }

    updateMonthlyStats() {
        // ALL-TIME total wears = sum of item counts in every log entry
        let totalWearsAllTime = 0;
      
        Object.values(this.dailyLogs).forEach(log => {
          totalWearsAllTime += Array.isArray(log.items) ? log.items.length : 0;
        });
      
        // Write the same TOTAL to both IDs (safe even if one doesn't exist)
        const totalEl   = document.getElementById('total-wears');   // optional card
        const monthlyEl = document.getElementById('monthly-wears'); // your current card
      
        if (totalEl)   totalEl.textContent   = totalWearsAllTime;
        if (monthlyEl) monthlyEl.textContent = totalWearsAllTime;   // <-- shows TOTAL, not monthly
      }



    checkReminder() {
        if (!this.reminderSettings) {
            // Show reminder setup modal after a delay
            setTimeout(() => {
                document.getElementById('reminder-modal').classList.add('active');
            }, 2000);
            return;
        }
        
        const today = new Date();
        if (today.getDate() === this.reminderSettings.day) {
            this.showMessage('Monthly wardrobe review reminder!', 'success');
        }
    }

    setReminder() {
        const day = parseInt(document.getElementById('reminder-day').value);
        this.reminderSettings = { day };
        this.saveReminderSettings();
        this.closeReminderModal();
        this.showMessage('Monthly reminder set successfully!', 'success');
    }

    closeReminderModal() {
        document.getElementById('reminder-modal').classList.remove('active');
    }

    showMessage(text, type) {
        // Remove existing messages
        document.querySelectorAll('.message').forEach(msg => msg.remove());
        
        const message = document.createElement('div');
        message.className = `message ${type}`;
        message.textContent = text;
        
        const activeTab = document.querySelector('.tab-content.active');
        activeTab.insertBefore(message, activeTab.firstChild);
        
        setTimeout(() => {
            message.remove();
        }, 5000);
    }

    saveWardrobe() {
        localStorage.setItem('wardrobe', JSON.stringify(this.wardrobe));
    }

    saveDailyLogs() {
        localStorage.setItem('dailyLogs', JSON.stringify(this.dailyLogs));
    }

    saveReminderSettings() {
        localStorage.setItem('reminderSettings', JSON.stringify(this.reminderSettings));
    }

    saveDonatedItems() {
        localStorage.setItem('donatedItems', JSON.stringify(this.donatedItems));
    }

    calculateReuseRate(item) {
        const daysSinceAdded = Math.floor((new Date() - new Date(item.dateAdded)) / (1000 * 60 * 60 * 24));
        if (daysSinceAdded === 0) return 0;
        
        const expectedWears = Math.floor(daysSinceAdded / 7); // Expected to wear once per week
        if (expectedWears === 0) return 0;
        
        return Math.min(100, Math.round((item.wearCount / expectedWears) * 100));
    }

    updateEnvironmentalStats() {
        // Calculate total carbon saved ONLY from logged outfits, not from all items
        let totalCarbonSaved = 0;
        let secondhandCount = 0;
        let totalReuseRate = 0;
        let itemCount = 0;
        let loggedItemIds = new Set();

        // Get all items that have been logged in outfits
        Object.values(this.dailyLogs).forEach(log => {
            log.items.forEach(itemId => {
                loggedItemIds.add(itemId);
            });
        });

        // Only calculate stats for items that have been worn
        this.wardrobe.forEach(item => {
            if (loggedItemIds.has(item.id)) {
                totalCarbonSaved += item.co2Saved || 0;
                totalReuseRate += this.calculateReuseRate(item);
                itemCount++;
            }
            if (item.source === 'secondhand') {
                secondhandCount++;
            }
        });

        // Add carbon saved from donated items
        this.donatedItems.forEach(donatedItem => {
            totalCarbonSaved += donatedItem.co2Saved || 0;
        });

        const averageReuseRate = itemCount > 0 ? Math.round(totalReuseRate / itemCount) : 0;

        document.getElementById('carbon-saved').textContent = Math.round(totalCarbonSaved * 10) / 10;
        document.getElementById('reuse-rate').textContent = averageReuseRate + '%';
        document.getElementById('secondhand-items').textContent = secondhandCount;

        this.updateCircularChart();
    }

    updateCircularChart() {
        // Calculate CO2 by category ONLY from logged outfits
        const categoryStats = {};
        let loggedItemIds = new Set();

        // Get all items that have been logged in outfits
        Object.values(this.dailyLogs).forEach(log => {
            log.items.forEach(itemId => {
                loggedItemIds.add(itemId);
            });
        });

        // Only count CO2 for items that have been worn
        this.wardrobe.forEach(item => {
            if (loggedItemIds.has(item.id)) {
                if (!categoryStats[item.category]) {
                    categoryStats[item.category] = 0;
                }
                categoryStats[item.category] += item.co2Saved || 0;
            }
        });

        // Add donated items
        this.donatedItems.forEach(item => {
            if (!categoryStats[item.category]) {
                categoryStats[item.category] = 0;
            }
            categoryStats[item.category] += item.co2Saved || 0;
        });

        const totalCo2 = Object.values(categoryStats).reduce((sum, co2) => sum + co2, 0);
        document.getElementById('chart-total').textContent = Math.round(totalCo2 * 10) / 10;

        // Create circular chart
        const svg = document.querySelector('.chart-svg-mobile');
        const existingSegments = svg.querySelectorAll('.chart-segment');
        existingSegments.forEach(segment => segment.remove());

        const colors = {
            'tops': '#FF6B6B',
            'bottoms': '#4ECDC4',
            'dresses': '#45B7D1',
            'outerwear': '#96CEB4',
            'shoes': '#FFEAA7',
            'accessories': '#DDA0DD',
            'underwear': '#98D8C8'
        };

        let currentAngle = 0;
        const radius = 80;
        const circumference = 2 * Math.PI * radius;

        Object.entries(categoryStats).forEach(([category, co2]) => {
            if (co2 > 0) {
                const percentage = co2 / totalCo2;
                const angle = percentage * 360;
                const strokeDasharray = `${(percentage * circumference).toFixed(2)} ${circumference}`;
                const strokeDashoffset = -((currentAngle / 360) * circumference);

                const segment = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                segment.setAttribute('class', 'chart-segment');
                segment.setAttribute('cx', '100');
                segment.setAttribute('cy', '100');
                segment.setAttribute('r', radius);
                segment.setAttribute('fill', 'none');
                segment.setAttribute('stroke', colors[category] || '#667eea');
                segment.setAttribute('stroke-width', '20');
                segment.setAttribute('stroke-dasharray', strokeDasharray);
                segment.setAttribute('stroke-dashoffset', strokeDashoffset);
                segment.setAttribute('stroke-linecap', 'round');

                svg.appendChild(segment);
                currentAngle += angle;
            }
        });

        // Update legend
        this.updateChartLegend(categoryStats, colors);
    }

    updateChartLegend(categoryStats, colors) {
        const legend = document.getElementById('chart-legend');
        if (!legend) return;
        legend.innerHTML = '';

        const total = Object.values(categoryStats).reduce((s, v) => s + v, 0) || 1;

        Object.entries(categoryStats)
            .filter(([category, co2]) => co2 > 0)
            .sort((a, b) => b[1] - a[1])
            .forEach(([category, co2]) => {
                const legendItem = document.createElement('div');
                legendItem.className = 'legend-item';
                
                const categoryName = category.charAt(0).toUpperCase() + category.slice(1);
                const percent = Math.round((co2 / total) * 100);
                
                legendItem.innerHTML = `
                    <div class="legend-color" style="background-color: ${colors[category] || '#667eea'}"></div>
                    <span class="legend-text">${categoryName}</span>
                    <span class="legend-percent">${percent}%</span>
                    <span class="legend-value">£ ${Math.round(co2 * 10) / 10}</span>
                `;
                legend.appendChild(legendItem);
            });
    }

    openRemoveModal(itemId) {
        this.currentItemToDonate = this.wardrobe.find(item => item.id === itemId);
        if (this.currentItemToDonate) {
            document.getElementById('donate-modal').classList.add('active');
        }
    }

    closeDonateModal() {
        document.getElementById('donate-modal').classList.remove('active');
        this.currentItemToDonate = null;
    }

    removeItem() {
        if (!this.currentItemToDonate) return;

        // Simply remove the item from wardrobe
        this.wardrobe = this.wardrobe.filter(item => item.id !== this.currentItemToDonate.id);
        
        this.saveWardrobe();
        this.closeDonateModal();
        
        this.updateAnalytics();
        this.showMessage('Item removed from wardrobe.', 'success');
    }

}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.wardrobeTracker = new WardrobeTracker();
});

// Global functions for mobile interface
function logTodayOutfit() {
    try {
        if (window.wardrobeTracker) {
            window.wardrobeTracker.logDailyOutfit();
        } else {
            console.error('wardrobeTracker not initialized');
        }
    } catch (err) {
        alert('Please select at least one item before logging.');
        console.error(err);
    }
}

function resetAllData() {
    if (confirm('Are you sure you want to delete ALL data? This includes:\n\n• All clothing items\n• All outfit logs\n• All statistics\n• All settings\n\nThis action cannot be undone!')) {
        if (confirm('Last chance! Are you absolutely sure you want to reset everything?')) {
            // Clear all localStorage data
            localStorage.clear();
            
            // Reset the app instance
            if (window.wardrobeTracker) {
                window.wardrobeTracker.wardrobe = [];
                window.wardrobeTracker.dailyLogs = {};
                window.wardrobeTracker.reminderSettings = null;
                window.wardrobeTracker.donatedItems = [];
            }
            
            // Show success message
            alert('All data has been reset! The app will reload.');
            
            // Reload the page to refresh everything
            location.reload();
        }
    }
}

function closeApp() {
    if (confirm('Are you sure you want to close the app?')) {
        window.close();
    }
}

